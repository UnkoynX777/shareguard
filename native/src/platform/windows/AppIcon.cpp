#include "platform/windows/AppIcon.hpp"

#include <windows.h>

#include <objidl.h>
#include <shellapi.h>
#include <shlobj.h>
#include <wincodec.h>

#include <wrl/client.h>

namespace shareguard {
namespace {

using Microsoft::WRL::ComPtr;

HICON loadIcon(const std::wstring& path, unsigned size) {
  HICON icon = nullptr;
  if (SUCCEEDED(SHDefExtractIconW(path.c_str(), 0, 0, &icon, nullptr, MAKELONG(size, size))) && icon != nullptr) {
    return icon;
  }
  HICON large = nullptr;
  if (ExtractIconExW(path.c_str(), 0, &large, nullptr, 1) > 0 && large != nullptr) return large;
  return nullptr;
}

std::vector<std::uint8_t> encodePng(IWICImagingFactory* factory, IWICBitmapSource* source) {
  ComPtr<IStream> stream;
  if (FAILED(CreateStreamOnHGlobal(nullptr, TRUE, &stream))) return {};
  ComPtr<IWICBitmapEncoder> encoder;
  if (FAILED(factory->CreateEncoder(GUID_ContainerFormatPng, nullptr, &encoder)) ||
      FAILED(encoder->Initialize(stream.Get(), WICBitmapEncoderNoCache))) {
    return {};
  }
  ComPtr<IWICBitmapFrameEncode> frame;
  if (FAILED(encoder->CreateNewFrame(&frame, nullptr)) || FAILED(frame->Initialize(nullptr))) return {};
  UINT width = 0;
  UINT height = 0;
  source->GetSize(&width, &height);
  WICPixelFormatGUID format = GUID_WICPixelFormat32bppBGRA;
  if (FAILED(frame->SetSize(width, height)) || FAILED(frame->SetPixelFormat(&format)) ||
      FAILED(frame->WriteSource(source, nullptr)) || FAILED(frame->Commit()) || FAILED(encoder->Commit())) {
    return {};
  }
  STATSTG stat{};
  if (FAILED(stream->Stat(&stat, STATFLAG_NONAME)) || stat.cbSize.QuadPart > 1024 * 1024) return {};
  std::vector<std::uint8_t> bytes(static_cast<std::size_t>(stat.cbSize.QuadPart));
  const LARGE_INTEGER start{};
  ULONG read = 0;
  if (FAILED(stream->Seek(start, STREAM_SEEK_SET, nullptr)) ||
      FAILED(stream->Read(bytes.data(), static_cast<ULONG>(bytes.size()), &read))) {
    return {};
  }
  bytes.resize(read);
  return bytes;
}

}

std::vector<std::uint8_t> executableIconPng(const std::wstring& path, unsigned size) {
  if (path.empty()) return {};
  HICON icon = loadIcon(path, size);
  if (icon == nullptr) return {};
  std::vector<std::uint8_t> png;
  ComPtr<IWICImagingFactory> factory;
  ComPtr<IWICBitmap> bitmap;
  if (SUCCEEDED(CoCreateInstance(CLSID_WICImagingFactory, nullptr, CLSCTX_INPROC_SERVER, IID_PPV_ARGS(&factory))) &&
      SUCCEEDED(factory->CreateBitmapFromHICON(icon, &bitmap))) {
    UINT width = 0;
    UINT height = 0;
    bitmap->GetSize(&width, &height);
    ComPtr<IWICBitmapScaler> scaler;
    if (width != size && SUCCEEDED(factory->CreateBitmapScaler(&scaler)) &&
        SUCCEEDED(scaler->Initialize(bitmap.Get(), size, size, WICBitmapInterpolationModeFant))) {
      png = encodePng(factory.Get(), scaler.Get());
    } else {
      png = encodePng(factory.Get(), bitmap.Get());
    }
  }
  DestroyIcon(icon);
  return png;
}

}
