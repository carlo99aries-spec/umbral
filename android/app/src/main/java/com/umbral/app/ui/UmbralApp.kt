package com.umbral.app.ui

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import coil.compose.AsyncImage
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.google.android.gms.tasks.CancellationTokenSource
import com.umbral.app.data.ApiException
import com.umbral.app.data.FeedPost
import com.umbral.app.data.PlaceSelection
import com.umbral.app.data.PublicUser
import com.umbral.app.data.UmbralApi
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import java.io.IOException

private val Ink = Color(0xFF06263A)
private val Muted = Color(0xFF35566D)
private val Cyan = Color(0xFF35BDF2)

enum class NfcInteractionMode {
    SHARE,
    SCAN,
}

@Composable
fun UmbralApp(api: UmbralApi) {
    var user by remember { mutableStateOf<PublicUser?>(null) }
    var posts by remember { mutableStateOf<List<FeedPost>>(emptyList()) }
    var checkingSession by remember { mutableStateOf(true) }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var nfcInteractionMode by remember { mutableStateOf<NfcInteractionMode?>(null) }
    val scope = rememberCoroutineScope()

    LaunchedEffect(api) {
        try {
            val feed = api.feed()
            user = feed.user
            posts = feed.posts
        } catch (exception: Exception) {
            error = exception.toUserMessage()
        } finally {
            checkingSession = false
        }
    }

    fun signIn(identifier: String, password: String) {
        scope.launch {
            busy = true
            error = ""
            try {
                val signedInUser = api.login(identifier, password)
                val feed = api.feed()
                user = feed.user ?: signedInUser
                posts = feed.posts
            } catch (exception: Exception) {
                error = exception.toUserMessage()
            } finally {
                busy = false
            }
        }
    }

    fun signOut() {
        scope.launch {
            busy = true
            error = ""
            try {
                api.logout()
                user = null
                posts = emptyList()
            } catch (exception: Exception) {
                error = exception.toUserMessage()
            } finally {
                busy = false
            }
        }
    }

    fun reloadFeed() {
        scope.launch {
            busy = true
            error = ""
            try {
                val feed = api.feed()
                user = feed.user
                posts = feed.posts
            } catch (exception: Exception) {
                error = exception.toUserMessage()
            } finally {
                busy = false
            }
        }
    }

    when {
        checkingSession -> LoadingScreen()
        user == null -> LoginScreen(
            busy = busy,
            error = error,
            onLogin = ::signIn,
        )
        nfcInteractionMode != null -> InteractionNfcScreen(
            api = api,
            user = user!!,
            mode = nfcInteractionMode!!,
            onBack = { nfcInteractionMode = null },
            onRatingSubmitted = ::reloadFeed,
        )
        else -> FeedScreen(
            api = api,
            user = user!!,
            posts = posts,
            busy = busy,
            error = error,
            onReload = ::reloadFeed,
            onLogout = ::signOut,
            onPostPublished = ::reloadFeed,
            onNfcInteraction = { nfcInteractionMode = it },
        )
    }
}

@Composable
private fun LoadingScreen() {
    AppBackground {
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            CircularProgressIndicator(color = Cyan)
        }
    }
}

@Composable
private fun LoginScreen(
    busy: Boolean,
    error: String,
    onLogin: (String, String) -> Unit,
) {
    var identifier by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }

    AppBackground {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(24.dp),
            verticalArrangement = Arrangement.Center,
        ) {
            Text("umbral", fontSize = 36.sp, fontWeight = FontWeight.ExtraBold, color = Ink)
            Text(
                "Tu reputación se construye entre personas.",
                modifier = Modifier.padding(top = 6.dp, bottom = 24.dp),
                color = Muted,
            )
            Card(
                colors = CardDefaults.cardColors(containerColor = Color.White.copy(alpha = 0.88f)),
                shape = RoundedCornerShape(28.dp),
            ) {
                Column(
                    modifier = Modifier.padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    Text("Iniciar sesión", fontSize = 20.sp, fontWeight = FontWeight.Bold, color = Ink)
                    OutlinedTextField(
                        value = identifier,
                        onValueChange = { identifier = it },
                        modifier = Modifier.fillMaxWidth(),
                        label = { Text("Usuario o correo") },
                        singleLine = true,
                        enabled = !busy,
                    )
                    OutlinedTextField(
                        value = password,
                        onValueChange = { password = it },
                        modifier = Modifier.fillMaxWidth(),
                        label = { Text("Contraseña") },
                        singleLine = true,
                        enabled = !busy,
                        visualTransformation = PasswordVisualTransformation(),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                    )
                    if (error.isNotBlank()) ErrorMessage(error)
                    Button(
                        onClick = { onLogin(identifier.trim(), password) },
                        modifier = Modifier.fillMaxWidth(),
                        enabled = !busy && identifier.isNotBlank() && password.isNotBlank(),
                    ) {
                        Text(if (busy) "Conectando…" else "Entrar")
                    }
                }
            }
        }
    }
}

@Composable
private fun FeedScreen(
    api: UmbralApi,
    user: PublicUser,
    posts: List<FeedPost>,
    busy: Boolean,
    error: String,
    onReload: () -> Unit,
    onLogout: () -> Unit,
    onPostPublished: () -> Unit,
    onNfcInteraction: (NfcInteractionMode) -> Unit,
) {
    AppBackground {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 4.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("umbral", modifier = Modifier.weight(1f), fontSize = 25.sp, fontWeight = FontWeight.ExtraBold, color = Ink)
                    Text("@${user.handle}", color = Muted)
                    TextButton(onClick = onLogout, enabled = !busy) {
                        Text("Salir", color = Muted)
                    }
                }
            }
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    OutlinedButton(
                        onClick = { onNfcInteraction(NfcInteractionMode.SHARE) },
                        modifier = Modifier.weight(1f),
                        enabled = !busy,
                    ) {
                        Text("Compartir NFC")
                    }
                    OutlinedButton(
                        onClick = { onNfcInteraction(NfcInteractionMode.SCAN) },
                        modifier = Modifier.weight(1f),
                        enabled = !busy,
                    ) {
                        Text("Leer NFC")
                    }
                }
            }
            item {
                PostComposer(
                    api = api,
                    busy = busy,
                    onPostPublished = onPostPublished,
                )
            }
            if (error.isNotBlank()) {
                item { ErrorMessage(error) }
            }
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("Publicaciones", modifier = Modifier.weight(1f), fontWeight = FontWeight.Bold, color = Ink)
                    TextButton(onClick = onReload, enabled = !busy) {
                        Text(if (busy) "Actualizando…" else "Actualizar")
                    }
                }
            }
            if (posts.isEmpty()) {
                item {
                    Card(colors = CardDefaults.cardColors(containerColor = Color.White.copy(alpha = 0.88f))) {
                        Text(
                            "Todavía no hay publicaciones.",
                            modifier = Modifier.padding(20.dp),
                            color = Muted,
                        )
                    }
                }
            } else {
                items(posts, key = FeedPost::id) { post ->
                    FeedPostCard(
                        post = post,
                        api = api,
                        currentUserId = user.id,
                        onReload = onReload,
                    )
                }
            }
        }
    }
}

@Composable
private fun PostComposer(
    api: UmbralApi,
    busy: Boolean,
    onPostPublished: () -> Unit,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val locationClient = remember(context) {
        LocationServices.getFusedLocationProviderClient(context)
    }
    var caption by remember { mutableStateOf("") }
    var searchQuery by remember { mutableStateOf("") }
    var selectedPlace by remember { mutableStateOf<PlaceSelection?>(null) }
    var placeCandidate by remember { mutableStateOf<PlaceSelection?>(null) }
    var results by remember { mutableStateOf<List<PlaceSelection>>(emptyList()) }
    var findingLocation by remember { mutableStateOf(false) }
    var searching by remember { mutableStateOf(false) }
    var publishing by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf("") }
    var error by remember { mutableStateOf("") }

    fun reverseCurrentLocation() {
        scope.launch {
            findingLocation = true
            error = ""
            message = "Obteniendo tu ubicación…"
            try {
                val location = locationClient.getCurrentLocation(
                    Priority.PRIORITY_BALANCED_POWER_ACCURACY,
                    CancellationTokenSource().token,
                ).await() ?: throw IOException("Android no pudo obtener una ubicación actual")
                val place = api.reverseLocation(location.latitude, location.longitude)
                placeCandidate = place
                message = "Lugar cercano detectado. Confirma que sea correcto."
            } catch (exception: Exception) {
                message = ""
                error = exception.toUserMessage()
            } finally {
                findingLocation = false
            }
        }
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions(),
    ) { permissions ->
        if (
            permissions[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            permissions[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        ) {
            reverseCurrentLocation()
        } else {
            error = "No se concedió permiso de ubicación. Puedes buscar el lugar manualmente."
        }
    }

    fun requestCurrentLocation() {
        error = ""
        message = ""
        placeCandidate = null
        val hasFineLocation = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_FINE_LOCATION,
        ) == PackageManager.PERMISSION_GRANTED
        val hasCoarseLocation = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_COARSE_LOCATION,
        ) == PackageManager.PERMISSION_GRANTED
        if (hasFineLocation || hasCoarseLocation) {
            reverseCurrentLocation()
        } else {
            permissionLauncher.launch(
                arrayOf(
                    Manifest.permission.ACCESS_COARSE_LOCATION,
                    Manifest.permission.ACCESS_FINE_LOCATION,
                ),
            )
        }
    }

    Card(
        colors = CardDefaults.cardColors(containerColor = Color.White.copy(alpha = 0.9f)),
        shape = RoundedCornerShape(24.dp),
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Text("¿Qué quieres compartir?", fontWeight = FontWeight.Bold, color = Ink)
            OutlinedTextField(
                value = caption,
                onValueChange = { caption = it.take(280) },
                modifier = Modifier.fillMaxWidth(),
                placeholder = { Text("Escribe una publicación") },
                minLines = 2,
                maxLines = 5,
                enabled = !publishing,
                supportingText = { Text("${caption.length}/280") },
            )

            OutlinedButton(
                onClick = ::requestCurrentLocation,
                modifier = Modifier.fillMaxWidth(),
                enabled = !findingLocation && !publishing,
            ) {
                Text(if (findingLocation) "Buscando ubicación…" else "Usar mi ubicación actual")
            }
            if (message.isNotBlank()) Text(message, color = Muted, fontSize = 12.sp)
            if (error.isNotBlank()) ErrorMessage(error)

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = {
                        searchQuery = it
                        results = emptyList()
                        placeCandidate = null
                    },
                    modifier = Modifier.weight(1f),
                    label = { Text("Buscar un lugar") },
                    singleLine = true,
                    enabled = !searching && !publishing,
                )
                Button(
                    onClick = {
                        if (searchQuery.trim().length < 3) {
                            error = "Escribe al menos 3 caracteres para buscar."
                        } else {
                            scope.launch {
                                searching = true
                                error = ""
                                try {
                                    results = api.searchPlaces(searchQuery.trim())
                                    if (results.isEmpty()) message = "No encontramos lugares con esa búsqueda."
                                } catch (exception: Exception) {
                                    error = exception.toUserMessage()
                                } finally {
                                    searching = false
                                }
                            }
                        }
                    },
                    enabled = !searching && !publishing,
                ) {
                    Text(if (searching) "…" else "Buscar")
                }
            }
            results.forEach { place ->
                OutlinedButton(
                    onClick = {
                        selectedPlace = place
                        results = emptyList()
                        placeCandidate = null
                    },
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text("${place.name} · ${place.displayName}", maxLines = 2)
                }
            }

            placeCandidate?.let { candidate ->
                Card(
                    colors = CardDefaults.cardColors(containerColor = Color(0xFFE6F3FB)),
                    shape = RoundedCornerShape(16.dp),
                ) {
                    Column(Modifier.padding(12.dp)) {
                        Text("Lugar cercano detectado", fontWeight = FontWeight.Bold, color = Ink)
                        Text(candidate.name, color = Ink)
                        Text(candidate.displayName, color = Muted, fontSize = 12.sp)
                        TextButton(
                            onClick = {
                                selectedPlace = candidate
                                placeCandidate = null
                                message = "Ubicación seleccionada. Se compartirá al publicar."
                            },
                        ) {
                            Text("Seleccionar este lugar")
                        }
                    }
                }
            }

            selectedPlace?.let { place ->
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("Ubicación seleccionada", fontWeight = FontWeight.Bold, color = Ink)
                        Text(place.name, color = Muted)
                    }
                    TextButton(onClick = { selectedPlace = null }) {
                        Text("Quitar")
                    }
                }
            }

            Text(
                "La ubicación se solicita solo al pulsar. Las coordenadas se envían a OpenStreetMap; " +
                    "solo se adjunta el lugar que confirmes. No hay seguimiento continuo.",
                color = Muted,
                fontSize = 11.sp,
            )
            Button(
                onClick = {
                    scope.launch {
                        publishing = true
                        error = ""
                        try {
                            api.publishPost(caption, selectedPlace)
                            caption = ""
                            selectedPlace = null
                            searchQuery = ""
                            message = "Publicación compartida."
                            onPostPublished()
                        } catch (exception: Exception) {
                            error = exception.toUserMessage()
                        } finally {
                            publishing = false
                        }
                    }
                },
                modifier = Modifier.fillMaxWidth(),
                enabled = !publishing && !busy &&
                    (caption.isNotBlank() || selectedPlace != null),
            ) {
                Text(if (publishing) "Publicando…" else "Publicar")
            }
        }
    }
}

@Composable
private fun FeedPostCard(
    post: FeedPost,
    api: UmbralApi,
    currentUserId: String,
    onReload: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    var selectedPostStars by remember(post.id, post.myStars) {
        mutableIntStateOf(post.myStars ?: 0)
    }
    var selectedPlaceStars by remember(post.id, post.place?.myStars) {
        mutableIntStateOf(post.place?.myStars ?: 0)
    }
    var ratingBusy by remember(post.id) { mutableStateOf(false) }
    var commentText by remember(post.id) { mutableStateOf("") }
    var commentsExpanded by remember(post.id) { mutableStateOf(false) }
    var feedback by remember(post.id) { mutableStateOf("") }
    var error by remember(post.id) { mutableStateOf("") }

    Card(
        colors = CardDefaults.cardColors(containerColor = Color.White.copy(alpha = 0.92f)),
        shape = RoundedCornerShape(24.dp),
    ) {
        Column {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(14.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                UserAvatar(
                    name = post.author.displayName,
                    imageUrl = api.mediaUrl(post.author.avatarUrl),
                    hue = post.author.avatarHue,
                    modifier = Modifier.padding(end = 10.dp),
                )
                Column(Modifier.weight(1f)) {
                    Text(post.author.displayName, fontWeight = FontWeight.Bold, color = Ink)
                    Text("@${post.author.handle}", color = Muted, fontSize = 12.sp)
                }
                Text("${"%.1f".format(post.author.score)} ★", color = Muted, fontWeight = FontWeight.Bold)
            }
            post.imageUrl?.let { image ->
                AsyncImage(
                    model = api.mediaUrl(image),
                    contentDescription = "Imagen de ${post.author.displayName}",
                    modifier = Modifier
                        .fillMaxWidth()
                        .aspectRatio(1.4f)
                        .padding(horizontal = 12.dp)
                        .clip(RoundedCornerShape(18.dp)),
                    contentScale = ContentScale.Crop,
                )
            }
            post.videoUrl?.let {
                Text(
                    "Esta publicación contiene un video. La reproducción móvil se agregará en una siguiente etapa.",
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
                    color = Muted,
                    fontSize = 12.sp,
                )
            }
            if (post.caption.isNotBlank()) {
                Text(
                    post.caption,
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                    color = Ink,
                )
            }
            post.place?.let { place ->
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 8.dp)
                        .clip(RoundedCornerShape(16.dp))
                        .background(Color(0xFFE6F3FB))
                        .padding(12.dp),
                ) {
                    Text(place.name, fontWeight = FontWeight.Bold, color = Ink)
                    Text(place.displayName, color = Muted, fontSize = 12.sp)
                    Text(
                        place.averageStars?.let {
                            "Lugar: ${"%.1f".format(it)} ★ · ${place.ratingCount} calificaciones"
                        } ?: "Lugar aún sin calificaciones",
                        modifier = Modifier.padding(top = 4.dp),
                        color = Muted,
                        fontSize = 12.sp,
                    )
                    RatingPicker(
                        selectedStars = selectedPlaceStars,
                        enabled = !ratingBusy,
                        onSelect = { selectedPlaceStars = it },
                        onSave = {
                            scope.launch {
                                ratingBusy = true
                                error = ""
                                feedback = ""
                                try {
                                    api.ratePlace(place.id, selectedPlaceStars)
                                    feedback = "Calificación del lugar guardada."
                                    onReload()
                                } catch (exception: Exception) {
                                    error = exception.toUserMessage()
                                } finally {
                                    ratingBusy = false
                                }
                            }
                        },
                    )
                }
            }
            Text(
                post.averageStars?.let { "Publicación: ${"%.1f".format(it)} ★ · ${post.ratingCount} calificaciones" }
                    ?: "Publicación aún sin calificaciones",
                modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                color = Muted,
                fontSize = 12.sp,
            )
            if (post.author.id != currentUserId) {
                RatingPicker(
                    selectedStars = selectedPostStars,
                    enabled = !ratingBusy,
                    onSelect = { selectedPostStars = it },
                    onSave = {
                        scope.launch {
                            ratingBusy = true
                            error = ""
                            feedback = ""
                            try {
                                api.ratePost(post.id, selectedPostStars)
                                feedback = "Calificación de la publicación guardada."
                                onReload()
                            } catch (exception: Exception) {
                                error = exception.toUserMessage()
                            } finally {
                                ratingBusy = false
                            }
                        }
                    },
                )
            }
            TextButton(
                onClick = { commentsExpanded = !commentsExpanded },
                modifier = Modifier.padding(horizontal = 8.dp),
            ) {
                Text(
                    if (commentsExpanded) "Ocultar comentarios" else "Comentarios (${post.comments.size})",
                    color = Muted,
                )
            }
            if (commentsExpanded) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 4.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    post.comments.takeLast(3).forEach { comment ->
                        Column {
                            Text(comment.author, fontWeight = FontWeight.Bold, color = Ink, fontSize = 12.sp)
                            Text(comment.body, color = Muted, fontSize = 13.sp)
                        }
                    }
                    OutlinedTextField(
                        value = commentText,
                        onValueChange = { commentText = it.take(500) },
                        modifier = Modifier.fillMaxWidth(),
                        placeholder = { Text("Escribe un comentario") },
                        minLines = 1,
                        maxLines = 3,
                        enabled = !ratingBusy,
                    )
                    Button(
                        onClick = {
                            scope.launch {
                                ratingBusy = true
                                error = ""
                                feedback = ""
                                try {
                                    api.comment(post.id, commentText.trim())
                                    commentText = ""
                                    feedback = "Comentario publicado."
                                    onReload()
                                } catch (exception: Exception) {
                                    error = exception.toUserMessage()
                                } finally {
                                    ratingBusy = false
                                }
                            }
                        },
                        enabled = !ratingBusy && commentText.isNotBlank(),
                    ) {
                        Text(if (ratingBusy) "Enviando…" else "Comentar")
                    }
                }
            }
            if (error.isNotBlank()) {
                ErrorMessage(error)
            } else if (feedback.isNotBlank()) {
                Text(
                    feedback,
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 4.dp),
                    color = Muted,
                    fontSize = 12.sp,
                )
            }
        }
    }
}

@Composable
private fun RatingPicker(
    selectedStars: Int,
    enabled: Boolean,
    onSelect: (Int) -> Unit,
    onSave: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 4.dp),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            (1..5).forEach { stars ->
                TextButton(
                    onClick = { onSelect(stars) },
                    enabled = enabled,
                    contentPadding = PaddingValues(horizontal = 4.dp, vertical = 0.dp),
                ) {
                    Text(
                        "★",
                        color = if (selectedStars >= stars) Color(0xFFF2B84B) else Color(0xFFB8CBD9),
                        fontSize = 22.sp,
                    )
                }
            }
            Button(
                onClick = onSave,
                enabled = enabled && selectedStars in 1..5,
                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
            ) {
                Text(if (enabled) "Guardar" else "…", fontSize = 11.sp)
            }
        }
        Text(
            if (selectedStars == 0) "Elige de 1 a 5 estrellas" else "Seleccionaste $selectedStars de 5",
            color = Muted,
            fontSize = 11.sp,
        )
    }
}

@Composable
private fun UserAvatar(
    name: String,
    imageUrl: String?,
    hue: Int,
    modifier: Modifier = Modifier,
) {
    val color = Color.hsv((hue % 360).toFloat(), 0.42f, 0.94f)
    Box(
        modifier = modifier
            .size(42.dp)
            .clip(CircleShape)
            .background(color),
        contentAlignment = Alignment.Center,
    ) {
        if (imageUrl != null) {
            AsyncImage(
                model = imageUrl,
                contentDescription = null,
                modifier = Modifier
                    .fillMaxSize()
                    .clip(CircleShape),
                contentScale = ContentScale.Crop,
            )
        } else {
            Text(
                name.split(" ").mapNotNull { it.firstOrNull() }.take(2).joinToString(""),
                modifier = Modifier.padding(10.dp),
                color = Ink,
                fontWeight = FontWeight.Bold,
            )
        }
    }
}

@Composable
fun ErrorMessage(message: String) {
    Text(
        message,
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(Color(0xFFFFE5E9))
            .padding(12.dp),
        color = Color(0xFF8A4552),
        fontSize = 13.sp,
    )
}

@Composable
fun AppBackground(content: @Composable () -> Unit) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.linearGradient(
                    listOf(Color(0xFFCFE8F5), Color(0xFF3F7FD9), Color(0xFF8B7CF6)),
                ),
            ),
    ) {
        content()
    }
}

private fun Exception.toUserMessage(): String = when (this) {
    is ApiException -> message ?: "Error al conectar con Umbral"
    is IOException -> message ?: "No se pudo conectar. Revisa tu conexión."
    else -> "Ocurrió un error inesperado. Intenta de nuevo."
}
