package com.umbral.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.ui.graphics.Color
import com.umbral.app.data.UmbralApi
import com.umbral.app.ui.UmbralApp

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val api = UmbralApi(applicationContext)
        setContent {
            MaterialTheme(
                colorScheme = lightColorScheme(
                    primary = Color(0xFF35BDF2),
                    onPrimary = Color(0xFF06263A),
                    secondary = Color(0xFF8B7CF6),
                    background = Color(0xFFCFE8F5),
                    surface = Color.White,
                    onSurface = Color(0xFF06263A),
                ),
            ) {
                UmbralApp(api)
            }
        }
    }
}
