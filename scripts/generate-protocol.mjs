import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const specPath = path.join(root, "protocol", "messages.json");
const tsPath = path.join(root, "extension", "src", "protocol", "generated.ts");
const hppPath = path.join(root, "native", "src", "messaging", "generated", "ProtocolMessages.hpp");
const cppPath = path.join(root, "native", "src", "messaging", "generated", "ProtocolMessages.cpp");
const check = process.argv.includes("--check");
const notice = "Generated from protocol/messages.json by scripts/generate-protocol.mjs. Do not edit.";
const SCALARS = new Set(["string", "bool", "uint", "int", "number"]);
const DEFAULT_MAX_LENGTH = 4096;
const DEFAULT_MAX_ITEMS = 1024;

const spec = JSON.parse(readFileSync(specPath, "utf8"));
const enums = spec.enums ?? {};
const types = spec.types ?? {};

function pascal(name) {
  return name
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

function messageName(type) {
  return `${pascal(type)}Message`;
}

function normalize(field, where) {
  const value = typeof field === "string" ? { type: field } : { ...field };
  if (value.type === "array") {
    if (!value.items) throw new Error(`${where} is an array without items.`);
    value.items = normalize(value.items, `${where}[]`);
    value.maxItems ??= DEFAULT_MAX_ITEMS;
  } else if (value.type === "string") {
    value.maxLength ??= DEFAULT_MAX_LENGTH;
  } else if (!SCALARS.has(value.type) && !(value.type in enums) && !(value.type in types)) {
    throw new Error(`${where} uses unknown type ${value.type}.`);
  }
  value.optional = value.optional === true;
  return value;
}

function fieldsOf(definition, where) {
  return Object.entries(definition).map(([name, field]) => ({ name, ...normalize(field, `${where}.${name}`) }));
}

const typeList = Object.entries(types).map(([name, definition]) => ({ name, fields: fieldsOf(definition, name) }));
const direction = (key) =>
  Object.entries(spec[key] ?? {}).map(([type, definition]) => ({
    type,
    name: messageName(type),
    fields: fieldsOf(definition, type),
  }));
const toHelper = direction("toHelper");
const fromHelper = direction("fromHelper");
const allMessages = [...toHelper, ...fromHelper];

function tsType(field) {
  if (field.type === "array") return `${tsType(field.items)}[]`;
  if (field.type === "string") return "string";
  if (field.type === "bool") return "boolean";
  if (["uint", "int", "number"].includes(field.type)) return "number";
  return field.type;
}

function tsRead(field, value, where) {
  switch (field.type) {
    case "string":
      return `readString(${value}, ${where}, ${field.maxLength})`;
    case "bool":
      return `readBool(${value}, ${where})`;
    case "uint":
      return `readUint(${value}, ${where})`;
    case "int":
      return `readInt(${value}, ${where})`;
    case "number":
      return `readNumber(${value}, ${where})`;
    case "array":
      return `readArray(${value}, ${where}, ${field.maxItems}, (item, itemPath) => ${tsRead(field.items, "item", "itemPath")})`;
    default:
      if (field.type in enums) return `readEnum(${value}, ${where}, ${constName(field.type)})`;
      return `read${field.type}(${value}, ${where})`;
  }
}

function constName(enumName) {
  return enumName.replace(/([a-z])([A-Z])/g, "$1_$2").toUpperCase() + "_VALUES";
}

function tsReader(name, fields, literalType) {
  const required = fields.filter((field) => !field.optional);
  const optional = fields.filter((field) => field.optional);
  const lines = [];
  lines.push(`function read${name}(value: unknown, path: string): ${name} {`);
  lines.push(fields.length > 0 ? `  const source = readObject(value, path);` : `  readObject(value, path);`);
  const entries = [];
  if (literalType) entries.push(`type: "${literalType}"`);
  for (const field of required) entries.push(`${field.name}: ${tsRead(field, `source.${field.name}`, `\`\${path}.${field.name}\``)}`);
  lines.push(`  const result: ${name} = { ${entries.join(", ")} };`);
  for (const field of optional) {
    lines.push(`  if (source.${field.name} !== undefined) {`);
    lines.push(`    result.${field.name} = ${tsRead(field, `source.${field.name}`, `\`\${path}.${field.name}\``)};`);
    lines.push(`  }`);
  }
  lines.push(`  return result;`);
  lines.push(`}`);
  return lines.join("\n");
}

function tsInterface(name, fields, literalType) {
  const lines = [`export interface ${name} {`];
  if (literalType) lines.push(`  type: "${literalType}";`);
  for (const field of fields) lines.push(`  ${field.name}${field.optional ? "?" : ""}: ${tsType(field)};`);
  lines.push("}");
  return lines.join("\n");
}

function tsParser(union, messages) {
  const lines = [`export function parse${union}(value: unknown): ${union} {`];
  lines.push(`  const source = readObject(value, "message");`);
  lines.push(`  switch (source.type) {`);
  for (const message of messages) {
    lines.push(`    case "${message.type}":`);
    lines.push(`      return read${message.name}(source, "${message.type}");`);
  }
  lines.push(`    default:`);
  lines.push(`      throw new ProtocolError(\`Unknown message type: \${String(source.type)}\`);`);
  lines.push(`  }`);
  lines.push(`}`);
  return lines.join("\n");
}

function generateTypeScript() {
  const parts = [`// ${notice}`, ""];
  parts.push(`export const PROTOCOL_VERSION = ${spec.protocolVersion};`);
  parts.push(`export const MIN_PROTOCOL_VERSION = ${spec.minProtocolVersion};`);
  for (const [name, values] of Object.entries(enums)) {
    parts.push(`export const ${constName(name)} = [${values.map((value) => `"${value}"`).join(", ")}] as const;`);
    parts.push(`export type ${name} = (typeof ${constName(name)})[number];`);
  }
  const helpers = [];
  helpers.push(`
export class ProtocolError extends Error {}

function readObject(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new ProtocolError(\`\${path} must be an object.\`);
  }
  return value as Record<string, unknown>;
}

function readString(value: unknown, path: string, maxLength: number): string {
  if (typeof value !== "string") throw new ProtocolError(\`\${path} must be a string.\`);
  if (value.length > maxLength) throw new ProtocolError(\`\${path} is longer than \${maxLength} characters.\`);
  return value;
}

function readBool(value: unknown, path: string): boolean {
  if (typeof value !== "boolean") throw new ProtocolError(\`\${path} must be a boolean.\`);
  return value;
}

function readUint(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new ProtocolError(\`\${path} must be a non-negative integer.\`);
  }
  return value;
}

function readInt(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value)) throw new ProtocolError(\`\${path} must be an integer.\`);
  return value;
}

function readNumber(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new ProtocolError(\`\${path} must be a number.\`);
  return value;
}

function readEnum<T extends string>(value: unknown, path: string, values: readonly T[]): T {
  const match = values.find((candidate) => candidate === value);
  if (match === undefined) throw new ProtocolError(\`\${path} must be one of \${values.join(", ")}.\`);
  return match;
}

function readArray<T>(value: unknown, path: string, maxItems: number, item: (value: unknown, path: string) => T): T[] {
  if (!Array.isArray(value)) throw new ProtocolError(\`\${path} must be a list.\`);
  if (value.length > maxItems) throw new ProtocolError(\`\${path} has more than \${maxItems} items.\`);
  return value.map((entry: unknown, index) => item(entry, \`\${path}[\${index}]\`));
}`);
  const body = [];
  for (const type of typeList) {
    body.push("", tsInterface(type.name, type.fields), "", tsReader(type.name, type.fields));
  }
  for (const message of allMessages) {
    body.push("", tsInterface(message.name, message.fields, message.type), "", tsReader(message.name, message.fields, message.type));
  }
  const used = body.join("\n");
  const blocks = helpers.join("").split(/\n(?=function |export class )/);
  parts.push(
    blocks
      .filter((block) => {
        const name = /^function (\w+)/.exec(block)?.[1];
        return name === undefined || used.includes(`${name}(`);
      })
      .join("\n"),
  );
  parts.push(...body);
  parts.push("", `export type ClientMessage = ${toHelper.map((message) => message.name).join(" | ")};`);
  parts.push(`export type HelperMessage = ${fromHelper.map((message) => message.name).join(" | ")};`);
  parts.push("", tsParser("ClientMessage", toHelper), "", tsParser("HelperMessage", fromHelper), "");
  return parts.join("\n");
}

function cppType(field) {
  let base;
  if (field.type === "array") base = `std::vector<${cppType({ ...field.items, optional: false })}>`;
  else if (field.type === "string" || field.type in enums) base = "std::string";
  else if (field.type === "bool") base = "bool";
  else if (field.type === "uint") base = "std::uint64_t";
  else if (field.type === "int") base = "std::int64_t";
  else if (field.type === "number") base = "double";
  else base = field.type;
  return field.optional ? `std::optional<${base}>` : base;
}

function cppInit(field) {
  if (field.optional) return "";
  if (field.type === "bool") return " = false";
  if (["uint", "int"].includes(field.type)) return " = 0";
  if (field.type === "number") return " = 0.0";
  return "";
}

function cppRead(field, value, target, where) {
  switch (field.type) {
    case "string":
      return `readValue(${value}, ${where}, ${target}, ${field.maxLength}, error)`;
    case "bool":
    case "uint":
    case "int":
    case "number":
      return `readValue(${value}, ${where}, ${target}, error)`;
    case "array":
      return `readList(${value}, ${where}, ${target}, ${field.maxItems}, error, [&](const Json& item, const std::string& itemPath, auto& out) { return ${cppRead(field.items, "item", "out", "itemPath")}; })`;
    default:
      if (field.type in enums) {
        return `readEnum(${value}, ${where}, ${target}, {${enums[field.type].map((entry) => `"${entry}"`).join(", ")}}, error)`;
      }
      return `read(${value}, ${where}, ${target}, error)`;
  }
}

function cppWrite(field, value) {
  if (field.type === "array") {
    return `writeList(${value}, [](const auto& item) { return ${cppWrite(field.items, "item")}; })`;
  }
  if (field.type in types) return `write(${value})`;
  return `Json(${value})`;
}

function cppStruct(name, fields, literalType) {
  const lines = [`struct ${name} {`];
  if (literalType) lines.push(`  static constexpr const char* kType = "${literalType}";`);
  for (const field of fields) lines.push(`  ${cppType(field)} ${field.name}${cppInit(field)};`);
  lines.push("};");
  return lines.join("\n");
}

function cppReader(name, fields) {
  const unused = fields.length === 0 ? "[[maybe_unused]] " : "";
  const lines = [`bool read(const Json& value, const std::string& path, ${unused}${name}& out, std::string& error) {`];
  lines.push(`  if (!value.is_object()) return fail(error, path, "must be an object.");`);
  for (const field of fields) {
    const where = `path + ".${field.name}"`;
    lines.push(`  if (const Json* field = member(value, "${field.name}")) {`);
    if (field.optional) {
      lines.push(`    out.${field.name}.emplace();`);
      lines.push(`    if (!${cppRead(field, "*field", `*out.${field.name}`, where)}) return false;`);
      lines.push(`  }`);
    } else {
      lines.push(`    if (!${cppRead(field, "*field", `out.${field.name}`, where)}) return false;`);
      lines.push(`  } else {`);
      lines.push(`    return fail(error, ${where}, "is missing.");`);
      lines.push(`  }`);
    }
  }
  lines.push(`  return true;`);
  lines.push(`}`);
  return lines.join("\n");
}

function cppWriter(name, fields, literalType) {
  const unused = fields.length === 0 ? "[[maybe_unused]] " : "";
  const lines = [`Json write(${unused}const ${name}& value) {`];
  lines.push(`  Json json = Json::object();`);
  if (literalType) lines.push(`  json["type"] = "${literalType}";`);
  for (const field of fields) {
    if (field.optional) {
      lines.push(`  if (value.${field.name}) json["${field.name}"] = ${cppWrite(field, `*value.${field.name}`)};`);
    } else {
      lines.push(`  json["${field.name}"] = ${cppWrite(field, `value.${field.name}`)};`);
    }
  }
  lines.push(`  return json;`);
  lines.push(`}`);
  return lines.join("\n");
}

function cppParser(union, messages) {
  const lines = [`std::optional<${union}> parse${union}(const std::string& json, std::string& error) {`];
  lines.push(`  const Json root = Json::parse(json, nullptr, false);`);
  lines.push(`  if (root.is_discarded() || !root.is_object()) {`);
  lines.push(`    error = "Message is not a JSON object.";`);
  lines.push(`    return std::nullopt;`);
  lines.push(`  }`);
  lines.push(`  const Json* type = member(root, "type");`);
  lines.push(`  if (type == nullptr || !type->is_string()) {`);
  lines.push(`    error = "Message type is missing.";`);
  lines.push(`    return std::nullopt;`);
  lines.push(`  }`);
  lines.push(`  const std::string& name = type->get_ref<const std::string&>();`);
  for (const message of messages) {
    lines.push(`  if (name == "${message.type}") {`);
    lines.push(`    ${message.name} message;`);
    lines.push(`    if (!read(root, "${message.type}", message, error)) return std::nullopt;`);
    lines.push(`    return message;`);
    lines.push(`  }`);
  }
  lines.push(`  error = "Unknown message type: " + name;`);
  lines.push(`  return std::nullopt;`);
  lines.push(`}`);
  return lines.join("\n");
}

function generateHeader() {
  const parts = [
    "// clang-format off",
    `// ${notice}`,
    "#pragma once",
    "",
    "#include <cstdint>",
    "#include <optional>",
    "#include <string>",
    "#include <variant>",
    "#include <vector>",
    "",
    "namespace shareguard::protocol {",
    "",
    `constexpr std::uint64_t kProtocolVersion = ${spec.protocolVersion};`,
    `constexpr std::uint64_t kMinProtocolVersion = ${spec.minProtocolVersion};`,
  ];
  for (const type of typeList) parts.push("", cppStruct(type.name, type.fields));
  for (const message of allMessages) parts.push("", cppStruct(message.name, message.fields, message.type));
  parts.push("", `using ClientMessage = std::variant<${toHelper.map((message) => message.name).join(", ")}>;`);
  parts.push(`using HelperMessage = std::variant<${fromHelper.map((message) => message.name).join(", ")}>;`);
  parts.push("", "std::optional<ClientMessage> parseClientMessage(const std::string& json, std::string& error);");
  parts.push("std::optional<HelperMessage> parseHelperMessage(const std::string& json, std::string& error);");
  parts.push("");
  for (const message of allMessages) parts.push(`std::string toJson(const ${message.name}& message);`);
  parts.push("", "}", "// clang-format on", "");
  return parts.join("\n");
}

function generateSource() {
  const parts = [
    "// clang-format off",
    `// ${notice}`,
    '#include "messaging/generated/ProtocolMessages.hpp"',
    "",
    "#include <nlohmann/json.hpp>",
    "",
    "#include <initializer_list>",
    "",
    "namespace shareguard::protocol {",
    "namespace {",
    "",
    "using Json = nlohmann::json;",
    `
bool fail(std::string& error, const std::string& path, const char* problem) {
  error = path + " " + problem;
  return false;
}

const Json* member(const Json& object, const char* key) {
  const auto found = object.find(key);
  return found == object.end() ? nullptr : &*found;
}

bool readValue(const Json& value, const std::string& path, std::string& out, std::size_t maxLength, std::string& error) {
  if (!value.is_string()) return fail(error, path, "must be a string.");
  const std::string& text = value.get_ref<const std::string&>();
  if (text.size() > maxLength) return fail(error, path, "is too long.");
  out = text;
  return true;
}

bool readValue(const Json& value, const std::string& path, bool& out, std::string& error) {
  if (!value.is_boolean()) return fail(error, path, "must be a boolean.");
  out = value.get<bool>();
  return true;
}

bool readValue(const Json& value, const std::string& path, std::uint64_t& out, std::string& error) {
  if (!value.is_number_unsigned()) return fail(error, path, "must be a non-negative integer.");
  out = value.get<std::uint64_t>();
  return true;
}

bool readValue(const Json& value, const std::string& path, std::int64_t& out, std::string& error) {
  if (!value.is_number_integer()) return fail(error, path, "must be an integer.");
  out = value.get<std::int64_t>();
  return true;
}

bool readValue(const Json& value, const std::string& path, double& out, std::string& error) {
  if (!value.is_number()) return fail(error, path, "must be a number.");
  out = value.get<double>();
  return true;
}

bool readEnum(const Json& value, const std::string& path, std::string& out, std::initializer_list<const char*> values,
              std::string& error) {
  if (!value.is_string()) return fail(error, path, "must be a string.");
  const std::string& text = value.get_ref<const std::string&>();
  for (const char* candidate : values) {
    if (text == candidate) {
      out = text;
      return true;
    }
  }
  return fail(error, path, "has an unknown value.");
}

template <typename T, typename Reader>
bool readList(const Json& value, const std::string& path, std::vector<T>& out, std::size_t maxItems, std::string& error,
              Reader reader) {
  if (!value.is_array()) return fail(error, path, "must be a list.");
  if (value.size() > maxItems) return fail(error, path, "has too many items.");
  out.clear();
  out.reserve(value.size());
  for (std::size_t index = 0; index < value.size(); ++index) {
    T item{};
    if (!reader(value[index], path + "[" + std::to_string(index) + "]", item)) return false;
    out.push_back(std::move(item));
  }
  return true;
}

template <typename T, typename Writer>
Json writeList(const std::vector<T>& values, Writer writer) {
  Json list = Json::array();
  for (const T& value : values) list.push_back(writer(value));
  return list;
}`,
  ];
  for (const type of typeList) {
    parts.push("", cppReader(type.name, type.fields), "", cppWriter(type.name, type.fields));
  }
  for (const message of allMessages) {
    parts.push("", cppReader(message.name, message.fields), "", cppWriter(message.name, message.fields, message.type));
  }
  parts.push("", "}", "", cppParser("ClientMessage", toHelper), "", cppParser("HelperMessage", fromHelper));
  for (const message of allMessages) {
    parts.push("", `std::string toJson(const ${message.name}& message) {`);
    parts.push(`  return write(message).dump(-1, ' ', false, Json::error_handler_t::replace);`);
    parts.push("}");
  }
  parts.push("", "}", "// clang-format on", "");
  return parts.join("\n");
}

async function formatTypeScript(source) {
  const require = createRequire(path.join(root, "extension", "package.json"));
  const prettier = require("prettier");
  const config = (await prettier.resolveConfig(tsPath)) ?? {};
  return prettier.format(source, { ...config, filepath: tsPath });
}

const outputs = [
  [tsPath, await formatTypeScript(generateTypeScript())],
  [hppPath, generateHeader()],
  [cppPath, generateSource()],
];

let stale = false;
for (const [file, content] of outputs) {
  let current = null;
  try {
    current = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  } catch {
    current = null;
  }
  if (current === content) continue;
  if (check) {
    console.error(`${path.relative(root, file)} is out of date. Run node scripts/generate-protocol.mjs.`);
    stale = true;
  } else {
    writeFileSync(file, content);
    console.log(`wrote ${path.relative(root, file)}`);
  }
}
process.exit(stale ? 1 : 0);
