package com.bjoey.app.data

import android.content.Context
import android.content.SharedPreferences

class ServerConfigManager(context: Context) {
    private val prefs: SharedPreferences =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun getBaseUrl(): String {
        return normalizeBaseUrl(prefs.getString(KEY_BASE_URL, DEFAULT_BASE_URL).orEmpty())
    }

    fun setBaseUrl(url: String) {
        prefs.edit()
            .putString(KEY_BASE_URL, normalizeBaseUrl(url))
            .apply()
    }

    companion object {
        private const val PREFS_NAME = "pos_server_config"
        private const val KEY_BASE_URL = "base_url"
        const val DEFAULT_BASE_URL = "https://example.trycloudflare.com"

        /** Endpoint path appended to the configured domain for shift heartbeats. */
        const val SYNC_SHIFT_PATH = "/api/pos/sync-shift"

        /**
         * Normalizes user input into a bare domain: trims whitespace, adds a scheme when missing,
         * removes trailing slashes, and strips any pasted API path so it never duplicates.
         */
        fun normalizeBaseUrl(url: String): String {
            val cleaned = url.trim()
            if (cleaned.isEmpty()) return DEFAULT_BASE_URL

            var result = cleaned.trimEnd('/')
            if (!result.startsWith("http://", ignoreCase = true) &&
                !result.startsWith("https://", ignoreCase = true)
            ) {
                result = "https://$result"
            }

            while (result.endsWith(SYNC_SHIFT_PATH, ignoreCase = true) ||
                result.endsWith("/api", ignoreCase = true)
            ) {
                result = if (result.endsWith(SYNC_SHIFT_PATH, ignoreCase = true)) {
                    result.substring(0, result.length - SYNC_SHIFT_PATH.length).trimEnd('/')
                } else {
                    result.substring(0, result.length - "/api".length).trimEnd('/')
                }
            }
            return result
        }
    }
}
