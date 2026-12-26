package app.shell;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Base64;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/** A window on the page of the game, whose files are inside the application. */
public class MainActivity extends Activity {
  // An address nobody owns, kept by Android for this use: the page is served as from a safe site, with no network.
  private static final String HOST = "appassets.androidplatform.net";
  private static final int PICK = 1;
  private static final int SAVE = 2;

  private WebView web;
  // What shows until the page does: the icon and a wheel, then after a while a sentence and a button.
  private LinearLayout waiting;
  private View wheel;
  private View slow;
  private View retry;
  private final Handler clock = new Handler(Looper.getMainLooper());
  private final Runnable late = () -> show(true);
  private final long started = SystemClock.elapsedRealtime();
  private ValueCallback<Uri[]> picking;
  // What the network may reach: '' when the application has no link.
  private String relay;

  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    boolean debuggable = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
    WebView.setWebContentsDebuggingEnabled(debuggable);
    relay = getString(R.string.relay);
    web = new WebView(this);
    web.setBackgroundColor(getColor(R.color.paper));
    WebSettings settings = web.getSettings();
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true);
    settings.setAllowFileAccess(false);
    settings.setSupportMultipleWindows(false);
    web.addJavascriptInterface(new Files(), "Files");
    if (!relay.isEmpty()) web.addJavascriptInterface(new Vault(this), "Vault");
    web.setWebViewClient(new Page(debuggable ? getIntent().getStringExtra("try") : null));
    web.setWebChromeClient(new Picker());

    FrameLayout frame = new FrameLayout(this);
    frame.addView(web);
    frame.addView(waitingScreen());
    frame.setOnApplyWindowInsetsListener((view, insets) -> {
      clear(view, insets);
      return Build.VERSION.SDK_INT >= 30 ? WindowInsets.CONSUMED : insets.consumeSystemWindowInsets();
    });
    setContentView(frame);
    if (!open(getIntent())) web.loadUrl("https://" + HOST + (relay.isEmpty() ? "/index.html" : "/home.html"));
  }

  private View waitingScreen() {
    ImageView icon = new ImageView(this);
    icon.setImageResource(R.mipmap.ic_launcher);
    TextView sentence = new TextView(this);
    sentence.setText(R.string.slow);
    sentence.setTextSize(18);
    sentence.setGravity(Gravity.CENTER);
    Button button = new Button(this);
    button.setText(R.string.retry);
    button.setOnClickListener((view) -> {
      wait20();
      web.reload();
    });
    wheel = new ProgressBar(this);
    slow = sentence;
    retry = button;
    waiting = new LinearLayout(this);
    waiting.setOrientation(LinearLayout.VERTICAL);
    waiting.setGravity(Gravity.CENTER);
    int gap = Math.round(12 * getResources().getDisplayMetrics().density);
    waiting.setPadding(gap * 2, gap * 2, gap * 2, gap * 2);
    waiting.addView(icon, gap * 8, gap * 8);
    for (View part : new View[] {wheel, slow, retry}) {
      LinearLayout.LayoutParams place = new LinearLayout.LayoutParams(-2, -2);
      place.topMargin = gap * 2;
      waiting.addView(part, place);
    }
    wait20();
    return waiting;
  }

  private void show(boolean tooLong) {
    wheel.setVisibility(tooLong ? View.GONE : View.VISIBLE);
    slow.setVisibility(tooLong ? View.VISIBLE : View.GONE);
    retry.setVisibility(tooLong ? View.VISIBLE : View.GONE);
  }

  private void wait20() {
    clock.removeCallbacks(late);
    show(false);
    clock.postDelayed(late, 20_000);
  }

  // The page is there once it holds its main part.
  private void look(WebView view) {
    view.evaluateJavascript("!!document.querySelector('main')", (there) -> {
      if (!"true".equals(there) || waiting.getVisibility() != View.VISIBLE) return;
      clock.removeCallbacks(late);
      waiting.setVisibility(View.GONE);
      Log.i("first", "page after " + (SystemClock.elapsedRealtime() - started) + " ms");
    });
  }

  @Override
  protected void onNewIntent(Intent intent) {
    super.onNewIntent(intent);
    open(intent);
  }

  // The code read by the camera: <scheme>://link#secret. The page asks before it links anything.
  private boolean open(Intent intent) {
    Uri url = intent.getData();
    if (relay.isEmpty() || url == null || !getString(R.string.scheme).equals(url.getScheme()) || !"link".equals(url.getHost())) return false;
    String secret = url.getFragment();
    // Used once: a screen drawn again does not come back to it.
    intent.setData(null);
    if (secret == null || !secret.matches("[A-Za-z0-9_-]{43}")) return false;
    web.loadUrl("https://" + HOST + "/remote/index.html#" + secret);
    return true;
  }

  // The page stays clear of the status bar, the notch and the keyboard.
  @SuppressWarnings("deprecation")
  private static void clear(android.view.View view, WindowInsets insets) {
    if (Build.VERSION.SDK_INT >= 30) {
      Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
      view.setPadding(i.left, i.top, i.right, i.bottom);
    } else {
      view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
          insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
    }
  }

  @Override
  protected void onDestroy() {
    clock.removeCallbacks(late);
    web.destroy();
    super.onDestroy();
  }

  private class Page extends WebViewClient {
    private String wanted;

    Page(String wanted) {
      this.wanted = wanted;
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
      Uri url = request.getUrl();
      // The relay is the only address the network reaches. Nothing else is ever fetched.
      if (!relay.isEmpty() && relay.equals(url.getScheme() + "://" + url.getEncodedAuthority())) return null;
      if (!HOST.equals(url.getHost())) return missing();
      String path = url.getPath() == null || "/".equals(url.getPath()) ? "/index.html" : url.getPath();
      if (path.contains("..")) return missing();
      try {
        return new WebResourceResponse(typeOf(path), "utf-8", getAssets().open("web" + path));
      } catch (IOException error) {
        return missing();
      }
    }

    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
      Uri url = request.getUrl();
      if (HOST.equals(url.getHost())) return false;
      // A link to elsewhere goes to the browser of the player: only the web, only on a touch.
      if (request.isForMainFrame() && request.hasGesture() && "https".equals(url.getScheme())) {
        try {
          startActivity(new Intent(Intent.ACTION_VIEW, url));
        } catch (ActivityNotFoundException error) {
          Log.w("shell", error);
        }
      }
      return true;
    }

    @Override
    public void onPageFinished(WebView view, String url) {
      look(view);
      try (InputStream script = getAssets().open("saving.js")) {
        byte[] all = new byte[script.available()];
        int read = script.read(all);
        view.evaluateJavascript(new String(all, 0, read, StandardCharsets.UTF_8), null);
      } catch (IOException error) {
        Log.e("shell", "saving", error);
      }
      if (wanted != null) Trial.run(view, wanted);
      wanted = null;
    }

    // The system took back the memory of the page: it starts again from what it kept.
    @Override
    public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
      recreate();
      return true;
    }
  }

  private static WebResourceResponse missing() {
    return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
  }

  private static String typeOf(String path) {
    Map<String, String> types = new HashMap<>();
    types.put("html", "text/html");
    types.put("js", "text/javascript");
    types.put("css", "text/css");
    types.put("json", "application/json");
    types.put("webmanifest", "application/manifest+json");
    types.put("svg", "image/svg+xml");
    types.put("png", "image/png");
    types.put("jpg", "image/jpeg");
    types.put("webp", "image/webp");
    String type = types.get(path.substring(path.lastIndexOf('.') + 1));
    return type == null ? "text/plain" : type;
  }

  private class Picker extends WebChromeClient {
    @Override
    public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
      if (picking != null) picking.onReceiveValue(null);
      picking = callback;
      // Any file: phones name the type of a saved game in too many ways, and the game reads it before taking it.
      Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
          .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
      try {
        startActivityForResult(intent, PICK);
      } catch (ActivityNotFoundException error) {
        picking = null;
        return false;
      }
      return true;
    }
  }

  private File pending() {
    return new File(getCacheDir(), "pending");
  }

  /** What saving.js calls: the player then chooses where the file goes. */
  private class Files {
    @JavascriptInterface
    public void save(String name, String base64) {
      try (OutputStream out = new FileOutputStream(pending())) {
        out.write(Base64.decode(base64, Base64.DEFAULT));
      } catch (IOException | IllegalArgumentException error) {
        notSaved(error);
        return;
      }
      runOnUiThread(() -> {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(name.endsWith(".json") ? "application/json" : "application/octet-stream")
            .putExtra(Intent.EXTRA_TITLE, name);
        try {
          startActivityForResult(intent, SAVE);
        } catch (ActivityNotFoundException error) {
          notSaved(error);
        }
      });
    }
  }

  private void notSaved(Exception error) {
    Log.e("shell", "saving", error);
    runOnUiThread(() -> Toast.makeText(this, R.string.not_saved, Toast.LENGTH_LONG).show());
  }

  @Override
  protected void onActivityResult(int request, int result, Intent data) {
    if (request == PICK && picking != null) {
      Uri[] chosen = null;
      if (result == RESULT_OK && data != null) {
        if (data.getClipData() != null) {
          chosen = new Uri[data.getClipData().getItemCount()];
          for (int i = 0; i < chosen.length; i++) chosen[i] = data.getClipData().getItemAt(i).getUri();
        } else if (data.getData() != null) {
          chosen = new Uri[] {data.getData()};
        }
      }
      picking.onReceiveValue(chosen);
      picking = null;
    } else if (request == SAVE && result == RESULT_OK && data != null && data.getData() != null) {
      try (InputStream in = new FileInputStream(pending()); OutputStream out = getContentResolver().openOutputStream(data.getData(), "wt")) {
        byte[] some = new byte[65536];
        for (int read = in.read(some); read > 0; read = in.read(some)) out.write(some, 0, read);
      } catch (IOException | SecurityException | NullPointerException error) {
        notSaved(error);
      }
    }
  }
}
