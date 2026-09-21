package com.simpraworld.universe;

import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;

import androidx.core.content.FileProvider;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;

// 캐시 파일을 MIME 명시해 공유 시트로 보냄.
// @capacitor/share는 모르는 확장자(.spu)를 "*/*"로 보내 카톡 등 메신저가 파일을 버림 → 직접 처리.
@CapacitorPlugin(name = "FileShare")
public class FileSharePlugin extends Plugin {
  @PluginMethod
  public void share(PluginCall call) {
    String path = call.getString("path");
    if (path == null) {
      call.reject("path required");
      return;
    }
    String mime = call.getString("mime", "application/octet-stream");
    try {
      File f = new File(getContext().getCacheDir(), path);
      Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
      Intent send = new Intent(Intent.ACTION_SEND);
      send.setType(mime);
      send.putExtra(Intent.EXTRA_STREAM, uri);
      send.setClipData(ClipData.newRawUri("", uri));
      send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
      Intent chooser = Intent.createChooser(send, call.getString("title", "Share"));
      chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
      getActivity().startActivity(chooser);
      call.resolve();
    } catch (Exception e) {
      call.reject(e.getLocalizedMessage());
    }
  }
}
