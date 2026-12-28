package com.umbral.app.data

import android.content.Context
import android.util.Base64
import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.HttpUrl
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties

class EncryptedSessionCookieJar(context: Context) : CookieJar {
    private val preferences = context.getSharedPreferences(PREFERENCES_NAME, Context.MODE_PRIVATE)

    override fun saveFromResponse(url: HttpUrl, cookies: List<Cookie>) {
        val session = cookies.firstOrNull { it.name == SESSION_COOKIE } ?: return
        if (session.expiresAt <= System.currentTimeMillis()) {
            clear()
            return
        }

        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.ENCRYPT_MODE, secretKey())
        val encrypted = cipher.iv + cipher.doFinal(session.toString().toByteArray(Charsets.UTF_8))
        val saved = preferences.edit()
            .putString(SESSION_KEY, Base64.encodeToString(encrypted, Base64.NO_WRAP))
            .commit()
        check(saved) { "Could not persist the encrypted Umbral session" }
    }

    override fun loadForRequest(url: HttpUrl): List<Cookie> {
        val encoded = preferences.getString(SESSION_KEY, null) ?: return emptyList()
        val encrypted = Base64.decode(encoded, Base64.NO_WRAP)
        check(encrypted.size > GCM_IV_BYTES) { "Stored Umbral session is invalid" }

        val iv = encrypted.copyOfRange(0, GCM_IV_BYTES)
        val payload = encrypted.copyOfRange(GCM_IV_BYTES, encrypted.size)
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.DECRYPT_MODE, secretKey(), GCMParameterSpec(GCM_TAG_BITS, iv))
        val serialized = cipher.doFinal(payload).toString(Charsets.UTF_8)
        val cookie = Cookie.parse(url, serialized)
            ?: throw IllegalStateException("Could not restore the Umbral session cookie")

        if (cookie.expiresAt <= System.currentTimeMillis()) {
            clear()
            return emptyList()
        }
        return if (cookie.matches(url)) listOf(cookie) else emptyList()
    }

    private fun clear() {
        val cleared = preferences.edit().remove(SESSION_KEY).commit()
        check(cleared) { "Could not clear the Umbral session" }
    }

    private fun secretKey(): SecretKey {
        val keyStore = KeyStore.getInstance(ANDROID_KEY_STORE).apply { load(null) }
        val existing = keyStore.getKey(KEY_ALIAS, null) as? SecretKey
        if (existing != null) return existing

        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEY_STORE)
        generator.init(
            KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true)
                .build(),
        )
        return generator.generateKey()
    }

    private companion object {
        const val PREFERENCES_NAME = "umbral_secure_session"
        const val SESSION_KEY = "encrypted_cookie"
        const val SESSION_COOKIE = "umbral_session"
        const val KEY_ALIAS = "umbral_session_key"
        const val ANDROID_KEY_STORE = "AndroidKeyStore"
        const val TRANSFORMATION = "AES/GCM/NoPadding"
        const val GCM_IV_BYTES = 12
        const val GCM_TAG_BITS = 128
    }
}
