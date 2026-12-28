package com.umbral.app.data

import android.content.Context
import com.umbral.app.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException

class UmbralApi(context: Context) {
    private val baseUrl = BuildConfig.API_BASE_URL.toHttpUrlOrThrow()
    private val client = OkHttpClient.Builder()
        .cookieJar(EncryptedSessionCookieJar(context.applicationContext))
        .build()

    suspend fun login(identifier: String, password: String): PublicUser {
        val response = execute(
            jsonRequest(
                path = "api/v1/mobile/auth/login",
                method = "POST",
                body = JSONObject()
                    .put("identifier", identifier)
                    .put("password", password),
            ),
        )
        return PublicUser.fromJson(response.getJSONObject("user"))
    }

    suspend fun feed(): FeedResponse =
        FeedResponse.fromJson(execute(Request.Builder().url(url("api/v1/mobile/feed")).get().build()))

    suspend fun logout() {
        execute(jsonRequest("api/v1/mobile/auth/logout", "POST", JSONObject()))
    }

    suspend fun searchPlaces(query: String): List<PlaceSelection> {
        val url = url("api/places/search").newBuilder()
            .addQueryParameter("q", query)
            .build()
        val response = execute(Request.Builder().url(url).get().build())
        val places = response.optJSONArray("places")
            ?: throw IOException("El servidor no devolvió resultados de lugares")
        return List(places.length()) { index ->
            PlaceSelection.fromJson(places.getJSONObject(index))
        }
    }

    suspend fun reverseLocation(latitude: Double, longitude: Double): PlaceSelection {
        val response = execute(
            jsonRequest(
                path = "api/places/reverse",
                method = "POST",
                body = JSONObject()
                    .put("latitude", latitude)
                    .put("longitude", longitude),
            ),
        )
        return PlaceSelection.fromJson(response.getJSONObject("place"))
    }

    suspend fun publishPost(caption: String, place: PlaceSelection?) {
        val body = JSONObject()
            .put("caption", caption)
            .put(
                "place",
                place?.let {
                    JSONObject()
                        .put("osmId", it.osmId)
                        .put("name", it.name)
                        .put("displayName", it.displayName)
                        .put("latitude", it.latitude)
                        .put("longitude", it.longitude)
                } ?: JSONObject.NULL,
            )
        execute(jsonRequest("api/v1/mobile/posts", "POST", body))
    }

    suspend fun ratePost(postId: String, stars: Int) {
        execute(
            jsonRequest(
                "api/v1/mobile/posts/$postId/rating",
                "POST",
                JSONObject().put("stars", stars),
            ),
        )
    }

    suspend fun ratePlace(placeId: String, stars: Int) {
        execute(
            jsonRequest(
                "api/v1/mobile/places/$placeId/rating",
                "POST",
                JSONObject().put("stars", stars),
            ),
        )
    }

    suspend fun comment(postId: String, body: String) {
        execute(
            jsonRequest(
                "api/v1/mobile/posts/$postId/comments",
                "POST",
                JSONObject().put("body", body),
            ),
        )
    }

    suspend fun issueInteractionCode(): InteractionCode =
        InteractionCode.fromJson(
            execute(jsonRequest("api/v1/mobile/interactions", "POST", JSONObject())),
        )

    suspend fun previewInteractionCode(code: String): InteractionTarget =
        InteractionTarget.fromJson(
            execute(Request.Builder().url(url("api/v1/mobile/interactions/$code")).get().build()),
        )

    suspend fun rateInteraction(code: String, stars: Int) {
        execute(
            jsonRequest(
                "api/v1/mobile/interactions/$code/rating",
                "POST",
                JSONObject().put("stars", stars),
            ),
        )
    }

    fun mediaUrl(path: String?): String? = path?.let { url(it).toString() }

    private suspend fun execute(request: Request): JSONObject = withContext(Dispatchers.IO) {
        client.newCall(request).execute().use { response ->
            val body = response.body?.string().orEmpty()
            val payload = if (body.isBlank()) JSONObject() else JSONObject(body)
            if (!response.isSuccessful) {
                val message = payload.optString("error").ifBlank { "Error al conectar con Umbral" }
                throw ApiException(response.code, message)
            }
            payload
        }
    }

    private fun jsonRequest(path: String, method: String, body: JSONObject): Request =
        Request.Builder()
            .url(url(path))
            .method(method, body.toString().toRequestBody(JSON_MEDIA_TYPE))
            .build()

    private fun url(path: String): HttpUrl =
        baseUrl.resolve(path) ?: throw IllegalStateException("La URL base de Umbral no es válida")

    private fun String.toHttpUrlOrThrow(): HttpUrl =
        toHttpUrlOrNull()
            ?: throw IllegalStateException("Configura UMBRAL_API_BASE_URL con una URL HTTP válida")

    private companion object {
        val JSON_MEDIA_TYPE = "application/json; charset=utf-8".toMediaType()
    }
}

class ApiException(val statusCode: Int, message: String) : IOException(message)
