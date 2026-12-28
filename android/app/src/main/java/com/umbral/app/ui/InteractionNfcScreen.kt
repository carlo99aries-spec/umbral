package com.umbral.app.ui

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.nfc.NfcAdapter
import android.nfc.Tag
import android.nfc.tech.IsoDep
import android.content.pm.PackageManager
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.text.style.TextAlign
import coil.compose.AsyncImage
import com.umbral.app.data.ApiException
import com.umbral.app.data.InteractionCode
import com.umbral.app.data.InteractionTarget
import com.umbral.app.data.PublicUser
import com.umbral.app.data.UmbralApi
import com.umbral.app.nfc.ActiveInteractionCode
import com.umbral.app.nfc.InteractionNfcProtocol
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.IOException
import java.time.Instant
import java.util.concurrent.atomic.AtomicBoolean

private val NfcInk = Color(0xFF06263A)
private val NfcMuted = Color(0xFF35566D)

@Composable
fun InteractionNfcScreen(
    api: UmbralApi,
    user: PublicUser,
    mode: NfcInteractionMode,
    onBack: () -> Unit,
    onRatingSubmitted: () -> Unit,
) {
    val context = LocalContext.current
    val activity = remember(context) { context.findActivity() }
    val adapter = remember(context) { NfcAdapter.getDefaultAdapter(context) }
    val scope = rememberCoroutineScope()
    val scanAttempted = remember { AtomicBoolean(false) }

    var interactionCode by remember { mutableStateOf<InteractionCode?>(null) }
    var scannedCode by remember { mutableStateOf<String?>(null) }
    var shareMessage by remember { mutableStateOf("") }
    var scanning by remember { mutableStateOf(false) }
    var target by remember { mutableStateOf<InteractionTarget?>(null) }
    var selectedStars by remember { mutableIntStateOf(0) }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var success by remember { mutableStateOf("") }

    DisposableEffect(Unit) {
        onDispose { ActiveInteractionCode.clear() }
    }

    LaunchedEffect(interactionCode) {
        val issuedCode = interactionCode ?: return@LaunchedEffect
        while (ActiveInteractionCode.isActive()) delay(300)
        if (interactionCode?.code == issuedCode.code) {
            interactionCode = null
            shareMessage = if (
                System.currentTimeMillis() < Instant.parse(issuedCode.expiresAt).toEpochMilli()
            ) {
                "Código leído. La otra persona puede continuar y calificarte."
            } else {
                "El código NFC venció. Puedes crear uno nuevo."
            }
        }
    }

    val readerCallback = remember(adapter, api, scope) {
        NfcAdapter.ReaderCallback { tag ->
            if (scanAttempted.compareAndSet(false, true)) {
                scope.launch {
                    scanning = false
                    busy = true
                    error = ""
                    try {
                        val code = readInteractionCode(tag)
                        target = api.previewInteractionCode(code)
                        scannedCode = code
                    } catch (exception: Exception) {
                        error = exception.toUserMessage()
                        scanAttempted.set(false)
                    } finally {
                        busy = false
                    }
                }
            }
        }
    }

    DisposableEffect(scanning, adapter, activity, readerCallback) {
        if (scanning && adapter != null && activity != null) {
            adapter.enableReaderMode(
                activity,
                readerCallback,
                NfcAdapter.FLAG_READER_NFC_A or
                    NfcAdapter.FLAG_READER_NFC_B or
                    NfcAdapter.FLAG_READER_SKIP_NDEF_CHECK,
                null,
            )
            onDispose { adapter.disableReaderMode(activity) }
        } else {
            onDispose {}
        }
    }

    LaunchedEffect(mode) {
        ActiveInteractionCode.clear()
        interactionCode = null
        scannedCode = null
        target = null
        selectedStars = 0
        scanning = false
        error = ""
        success = ""
    }

    AppBackground {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            TextButton(onClick = onBack, enabled = !busy) {
                Text("← Volver al feed", color = NfcMuted)
            }
            Text(
                "Calificación en persona",
                fontSize = 25.sp,
                fontWeight = FontWeight.ExtraBold,
                color = NfcInk,
            )
            Text(
                "El NFC transmite un código de un solo uso, no tu contraseña ni tus datos privados.",
                color = NfcMuted,
                fontSize = 13.sp,
            )

            if (adapter == null) {
                ErrorMessage("Este dispositivo no tiene NFC.")
            } else if (!adapter.isEnabled) {
                ErrorMessage("Activa NFC en los ajustes del teléfono para continuar.")
            } else if (mode == NfcInteractionMode.SHARE &&
                !context.packageManager.hasSystemFeature(PackageManager.FEATURE_NFC_HOST_CARD_EMULATION)
            ) {
                ErrorMessage("Este dispositivo puede leer NFC, pero no compartir códigos entre teléfonos.")
            } else if (mode == NfcInteractionMode.SHARE) {
                ShareInteractionCode(
                    api = api,
                    userName = user.displayName,
                    interactionCode = interactionCode,
                    shareMessage = shareMessage,
                    busy = busy,
                    onBusyChange = { busy = it },
                    onCodeCreated = {
                        interactionCode = it
                        shareMessage = ""
                        ActiveInteractionCode.activate(it.code, Instant.parse(it.expiresAt).toEpochMilli())
                    },
                    onError = { error = it },
                    onStopSharing = {
                        ActiveInteractionCode.clear()
                        interactionCode = null
                        shareMessage = "Compartir NFC detenido."
                    },
                )
            } else {
                ReadInteractionCode(
                    scanning = scanning,
                    target = target,
                    selectedStars = selectedStars,
                    busy = busy,
                    onStartScan = {
                        if (activity == null) {
                            error = "No se pudo iniciar el lector NFC en esta pantalla."
                        } else {
                            scanAttempted.set(false)
                            error = ""
                            success = ""
                            target = null
                            scannedCode = null
                            selectedStars = 0
                            scanning = true
                        }
                    },
                    onStopScan = { scanning = false },
                    onSelectStars = { selectedStars = it },
                    onSubmit = {
                        val code = scannedCode
                        if (code == null || selectedStars !in 1..5) {
                            error = "Escanea un código y elige de 1 a 5 estrellas."
                        } else {
                            scope.launch {
                                busy = true
                                error = ""
                                success = ""
                                try {
                                    api.rateInteraction(code, selectedStars)
                                    success = "Calificación enviada. ${target?.displayName} recibió $selectedStars " +
                                        "estrella${if (selectedStars == 1) "" else "s"}."
                                    onRatingSubmitted()
                                    target = null
                                    scannedCode = null
                                    selectedStars = 0
                                } catch (exception: Exception) {
                                    error = exception.toUserMessage()
                                } finally {
                                    busy = false
                                }
                            }
                        }
                    },
                )
            }

            if (scanning) {
                Card(
                    colors = CardDefaults.cardColors(containerColor = Color.White.copy(alpha = 0.92f)),
                    shape = RoundedCornerShape(24.dp),
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(22.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        CircularProgressIndicator(color = Color(0xFF35BDF2))
                        Text(
                            "Acerca la parte trasera de ambos teléfonos",
                            color = NfcInk,
                            fontWeight = FontWeight.Bold,
                            textAlign = TextAlign.Center,
                        )
                        Text(
                            "La otra persona debe tener Umbral abierto y haber activado «Compartir NFC».",
                            color = NfcMuted,
                            textAlign = TextAlign.Center,
                            fontSize = 12.sp,
                        )
                        TextButton(onClick = { scanning = false }) {
                            Text("Cancelar", color = NfcMuted)
                        }
                    }
                    if (busy && mode == NfcInteractionMode.SCAN && target == null) {
                        CircularProgressIndicator(
                            modifier = Modifier.align(Alignment.CenterHorizontally),
                            color = Color(0xFF35BDF2),
                        )
                        Text(
                            "Validando el código y el perfil…",
                            modifier = Modifier.fillMaxWidth(),
                            color = NfcMuted,
                            textAlign = TextAlign.Center,
                            fontSize = 12.sp,
                        )
                    }
                }
            }

            if (error.isNotBlank()) ErrorMessage(error)
            if (success.isNotBlank()) {
                Text(
                    success,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(Color(0xFFDDF3E8))
                        .padding(14.dp),
                    color = Color(0xFF245D48),
                )
            }
        }
    }
}

@Composable
private fun ShareInteractionCode(
    api: UmbralApi,
    userName: String,
    interactionCode: InteractionCode?,
    shareMessage: String,
    busy: Boolean,
    onBusyChange: (Boolean) -> Unit,
    onCodeCreated: (InteractionCode) -> Unit,
    onError: (String) -> Unit,
    onStopSharing: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    Card(
        colors = CardDefaults.cardColors(containerColor = Color.White.copy(alpha = 0.92f)),
        shape = RoundedCornerShape(24.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text("Comparte tu código NFC", fontWeight = FontWeight.Bold, color = NfcInk)
            Text(
                "Solo al pulsar el botón crearás un código. Quien lo escanee verá tu perfil y podrá calificarte. " +
                    "Cada código se usa una vez, vence en 24 horas y respeta tu límite diario.",
                color = NfcMuted,
                fontSize = 13.sp,
            )
            if (interactionCode == null) {
                if (shareMessage.isNotBlank()) {
                    Text(shareMessage, color = NfcMuted, fontSize = 13.sp)
                }
                Button(
                    onClick = {
                        scope.launch {
                            onBusyChange(true)
                            onError("")
                            try {
                                onCodeCreated(api.issueInteractionCode())
                            } catch (exception: Exception) {
                                onError(exception.toUserMessage())
                            } finally {
                                onBusyChange(false)
                            }
                        }
                    },
                    modifier = Modifier.fillMaxWidth(),
                    enabled = !busy,
                ) {
                    Text(if (busy) "Creando código…" else "Activar y compartir código NFC")
                }
            } else {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .background(Color(0xFFE6F3FB))
                        .padding(18.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Text(userName, fontWeight = FontWeight.Bold, color = NfcInk)
                        Text(
                            "NFC ACTIVO",
                            color = Color(0xFF245D48),
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 18.sp,
                        )
                        Text(
                            "Mantén esta pantalla abierta y acerca aquí la parte trasera del otro teléfono.",
                            color = NfcMuted,
                            textAlign = TextAlign.Center,
                            fontSize = 12.sp,
                        )
                    }
                }
                OutlinedButton(
                    onClick = onStopSharing,
                    modifier = Modifier.fillMaxWidth(),
                    enabled = !busy,
                ) {
                    Text("Detener y ocultar mi código")
                }
            }
            Text(
                "Android no muestra un permiso emergente para NFC. El intercambio solo se activa cuando tú lo solicitas.",
                color = NfcMuted,
                fontSize = 11.sp,
            )
        }
    }
}

@Composable
private fun ReadInteractionCode(
    scanning: Boolean,
    target: InteractionTarget?,
    selectedStars: Int,
    busy: Boolean,
    onStartScan: () -> Unit,
    onStopScan: () -> Unit,
    onSelectStars: (Int) -> Unit,
    onSubmit: () -> Unit,
) {
    Card(
        colors = CardDefaults.cardColors(containerColor = Color.White.copy(alpha = 0.92f)),
        shape = RoundedCornerShape(24.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text("Lee un código NFC", fontWeight = FontWeight.Bold, color = NfcInk)
            Text(
                "La otra persona debe iniciar voluntariamente «Compartir NFC» en su Umbral.",
                color = NfcMuted,
                fontSize = 13.sp,
            )
            if (target == null) {
                Button(
                    onClick = onStartScan,
                    modifier = Modifier.fillMaxWidth(),
                    enabled = !busy && !scanning,
                ) {
                    Text(if (scanning) "Buscando…" else "Iniciar lector NFC")
                }
                if (scanning) {
                    TextButton(onClick = onStopScan, modifier = Modifier.align(Alignment.CenterHorizontally)) {
                        Text("Cancelar", color = NfcMuted)
                    }
                }
            } else {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    InteractionAvatar(
                        name = target.displayName,
                        hue = target.avatarHue,
                        imageUrl = target.avatarUrl,
                    )
                    Column {
                        Text(target.displayName, color = NfcInk, fontWeight = FontWeight.Bold)
                        Text("@${target.handle}", color = NfcMuted, fontSize = 12.sp)
                        Text("Puntaje actual ${"%.1f".format(target.score)} ★", color = NfcMuted, fontSize = 12.sp)
                    }
                }
                Text("¿Cómo fue tu interacción?", color = NfcMuted)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceEvenly,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    (1..5).forEach { stars ->
                        TextButton(
                            onClick = { onSelectStars(stars) },
                            enabled = !busy,
                        ) {
                            Text(
                                "★",
                                fontSize = 28.sp,
                                color = if (stars <= selectedStars) Color(0xFFF2B84B) else Color(0xFFB8CBD9),
                            )
                        }
                    }
                }
                Text(
                    if (selectedStars == 0) "Elige entre 1 y 5 estrellas" else "Seleccionaste $selectedStars de 5",
                    color = NfcMuted,
                    fontSize = 12.sp,
                )
                Button(
                    onClick = onSubmit,
                    modifier = Modifier.fillMaxWidth(),
                    enabled = !busy && selectedStars in 1..5,
                ) {
                    Text(if (busy) "Enviando…" else "Enviar calificación")
                }
            }
        }
    }
}

@Composable
private fun InteractionAvatar(name: String, hue: Int, imageUrl: String?) {
    Box(
        modifier = Modifier
            .size(56.dp)
            .clip(CircleShape)
            .background(Color.hsv((hue % 360).toFloat(), 0.42f, 0.94f)),
        contentAlignment = Alignment.Center,
    ) {
        if (imageUrl != null) {
            AsyncImage(
                model = imageUrl,
                contentDescription = null,
                modifier = Modifier.fillMaxSize().clip(CircleShape),
            )
        } else {
            Text(
                name.split(" ").mapNotNull { it.firstOrNull() }.take(2).joinToString(""),
                color = NfcInk,
                fontWeight = FontWeight.Bold,
            )
        }
    }
}

private suspend fun readInteractionCode(tag: Tag): String = withContext(Dispatchers.IO) {
    val isoDep = IsoDep.get(tag) ?: throw IOException("El otro teléfono no comparte un código Umbral por NFC.")
    isoDep.connect()
    try {
        val selected = isoDep.transceive(InteractionNfcProtocol.selectAidApdu())
        if (!InteractionNfcProtocol.isSuccessfulResponse(selected)) {
            throw IOException("El otro teléfono no ofrece un código NFC de Umbral.")
        }

        InteractionNfcProtocol.parseCodeResponse(
            isoDep.transceive(InteractionNfcProtocol.readCodeApdu()),
        ) ?: throw IOException("No se recibió un código NFC válido.")
    } finally {
        isoDep.close()
    }
}

private tailrec fun Context.findActivity(): Activity? = when (this) {
    is Activity -> this
    is ContextWrapper -> baseContext.findActivity()
    else -> null
}

private fun Exception.toUserMessage(): String = when (this) {
    is ApiException -> message ?: "Error al conectar con Umbral"
    is IOException -> message ?: "No se pudo conectar. Revisa tu conexión."
    else -> "Ocurrió un error inesperado. Intenta de nuevo."
}
