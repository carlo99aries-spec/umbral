package com.umbral.app.data

import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

data class PublicUser(
    val id: String,
    val handle: String,
    val displayName: String,
    val bio: String,
    val avatarHue: Int,
    val avatarUrl: String?,
    val coverUrl: String?,
) {
    companion object {
        fun fromJson(json: JSONObject) = PublicUser(
            id = json.requiredString("id"),
            handle = json.requiredString("handle"),
            displayName = json.requiredString("displayName"),
            bio = json.requiredString("bio"),
            avatarHue = json.getInt("avatarHue"),
            avatarUrl = json.nullableString("avatarUrl"),
            coverUrl = json.nullableString("coverUrl"),
        )
    }
}

data class PlaceSelection(
    val osmId: String,
    val name: String,
    val displayName: String,
    val latitude: Double,
    val longitude: Double,
) {
    companion object {
        fun fromJson(json: JSONObject) = PlaceSelection(
            osmId = json.requiredString("osmId"),
            name = json.requiredString("name"),
            displayName = json.requiredString("displayName"),
            latitude = json.getDouble("latitude"),
            longitude = json.getDouble("longitude"),
        )
    }
}

data class FeedAuthor(
    val id: String,
    val handle: String,
    val displayName: String,
    val avatarHue: Int,
    val avatarUrl: String?,
    val score: Double,
) {
    companion object {
        fun fromJson(json: JSONObject) = FeedAuthor(
            id = json.requiredString("id"),
            handle = json.requiredString("handle"),
            displayName = json.requiredString("displayName"),
            avatarHue = json.getInt("avatarHue"),
            avatarUrl = json.nullableString("avatarUrl"),
            score = json.getDouble("score"),
        )
    }
}

data class FeedPlace(
    val id: String,
    val name: String,
    val displayName: String,
    val averageStars: Double?,
    val ratingCount: Int,
    val myStars: Int?,
) {
    companion object {
        fun fromJson(json: JSONObject) = FeedPlace(
            id = json.requiredString("id"),
            name = json.requiredString("name"),
            displayName = json.requiredString("displayName"),
            averageStars = json.nullableDouble("avgStars"),
            ratingCount = json.getInt("ratingCount"),
            myStars = json.nullableInt("myStars"),
        )
    }
}

data class FeedComment(
    val id: String,
    val body: String,
    val author: String,
) {
    companion object {
        fun fromJson(json: JSONObject) = FeedComment(
            id = json.requiredString("id"),
            body = json.requiredString("body"),
            author = json.getJSONObject("author").requiredString("displayName"),
        )
    }
}

data class FeedPost(
    val id: String,
    val caption: String,
    val imageUrl: String?,
    val videoUrl: String?,
    val createdAt: String,
    val author: FeedAuthor,
    val averageStars: Double?,
    val ratingCount: Int,
    val myStars: Int?,
    val place: FeedPlace?,
    val comments: List<FeedComment>,
) {
    companion object {
        fun fromJson(json: JSONObject) = FeedPost(
            id = json.requiredString("id"),
            caption = json.requiredString("caption"),
            imageUrl = json.nullableString("imageUrl"),
            videoUrl = json.nullableString("videoUrl"),
            createdAt = json.requiredString("createdAt"),
            author = FeedAuthor.fromJson(json.getJSONObject("author")),
            averageStars = json.nullableDouble("avgStars"),
            ratingCount = json.getInt("ratingCount"),
            myStars = json.nullableInt("myStars"),
            place = json.nullableObject("place")?.let(FeedPlace::fromJson),
            comments = json.getJSONArray("comments").toObjectList(FeedComment::fromJson),
        )
    }
}

data class FeedResponse(
    val user: PublicUser?,
    val posts: List<FeedPost>,
) {
    companion object {
        fun fromJson(json: JSONObject): FeedResponse {
            val postArray = json.getJSONArray("posts")
            return FeedResponse(
                user = json.nullableObject("user")?.let(PublicUser::fromJson),
                posts = postArray.toObjectList(FeedPost::fromJson),
            )
        }
    }
}

data class InteractionCode(
    val code: String,
    val expiresAt: String,
) {
    companion object {
        fun fromJson(json: JSONObject) = InteractionCode(
            code = json.requiredString("code"),
            expiresAt = json.requiredString("expiresAt"),
        )
    }
}

data class InteractionTarget(
    val displayName: String,
    val handle: String,
    val score: Double,
    val avatarHue: Int,
    val avatarUrl: String?,
) {
    companion object {
        fun fromJson(json: JSONObject) = InteractionTarget(
            displayName = json.requiredString("displayName"),
            handle = json.requiredString("handle"),
            score = json.getDouble("score"),
            avatarHue = json.getInt("avatarHue"),
            avatarUrl = json.nullableString("avatarUrl"),
        )
    }
}

private fun JSONObject.requiredString(name: String): String {
    if (!has(name) || isNull(name)) throw JSONException("Missing required field: $name")
    return getString(name)
}

private fun JSONObject.nullableString(name: String): String? =
    if (!has(name) || isNull(name)) null else getString(name)

private fun JSONObject.nullableDouble(name: String): Double? =
    if (!has(name) || isNull(name)) null else getDouble(name)

private fun JSONObject.nullableInt(name: String): Int? =
    if (!has(name) || isNull(name)) null else getInt(name)

private fun JSONObject.nullableObject(name: String): JSONObject? =
    if (!has(name) || isNull(name)) null else getJSONObject(name)

private fun <T> JSONArray.toObjectList(transform: (JSONObject) -> T): List<T> =
    List(length()) { index -> transform(getJSONObject(index)) }
