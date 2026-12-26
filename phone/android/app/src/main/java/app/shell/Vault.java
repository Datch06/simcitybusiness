package app.shell;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Log;
import android.webkit.JavascriptInterface;

import java.io.DataInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * The keys of the phone link: one file, sealed by a key the phone never gives out, in the folder no backup takes.
 * The page calls it; the frames that show the work of the agents run no script.
 */
final class Vault {
  private static final String ALIAS = "phone-link";
  private static final int NONCE = 12;
  private final File file;

  Vault(Context context) {
    file = new File(context.getNoBackupFilesDir(), ALIAS);
  }

  private static SecretKey key() throws GeneralSecurityException, IOException {
    KeyStore store = KeyStore.getInstance("AndroidKeyStore");
    store.load(null);
    SecretKey kept = (SecretKey) store.getKey(ALIAS, null);
    if (kept != null) return kept;
    KeyGenerator maker = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
    maker.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
        .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
    return maker.generateKey();
  }

  @JavascriptInterface
  public synchronized String load() {
    if (!file.exists()) return "";
    try (DataInputStream in = new DataInputStream(new FileInputStream(file))) {
      byte[] all = new byte[(int) file.length()];
      in.readFully(all);
      Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
      cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, all, 0, NONCE));
      return new String(cipher.doFinal(all, NONCE, all.length - NONCE), StandardCharsets.UTF_8);
    } catch (GeneralSecurityException | IOException error) {
      // Unreadable: the phone is linked to nothing, and can be linked again.
      Log.w("shell", "vault", error);
      return "";
    }
  }

  @JavascriptInterface
  public synchronized boolean save(String text) {
    if (text == null || text.isEmpty()) {
      if (!file.exists() || file.delete()) return true;
      Log.w("shell", "vault: not deleted");
      return false;
    }
    File next = new File(file.getPath() + ".partial");
    try {
      Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
      cipher.init(Cipher.ENCRYPT_MODE, key());
      try (OutputStream out = new FileOutputStream(next)) {
        out.write(cipher.getIV());
        out.write(cipher.doFinal(text.getBytes(StandardCharsets.UTF_8)));
      }
      if (next.renameTo(file)) return true;
      Log.w("shell", "vault: not saved");
    } catch (GeneralSecurityException | IOException | RuntimeException error) {
      // The keystore of some phones throws what it did not announce.
      Log.w("shell", "vault", error);
    }
    return false;
  }
}
