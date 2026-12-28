package com.umbral.app.nfc

import java.nio.charset.StandardCharsets

object InteractionNfcProtocol {
    private val aid = byteArrayOf(0xF0.toByte(), 0x01, 0x55, 0x4D, 0x42, 0x52, 0x41, 0x4C)
    private val successStatus = byteArrayOf(0x90.toByte(), 0x00)

    fun selectAidApdu(): ByteArray = byteArrayOf(
        0x00,
        0xA4.toByte(),
        0x04,
        0x00,
        aid.size.toByte(),
    ) + aid + byteArrayOf(0x00)

    fun readCodeApdu(): ByteArray =
        byteArrayOf(0x00, 0xCA.toByte(), 0x00, 0x00, 0x00)

    fun isSelectAidApdu(command: ByteArray): Boolean {
        if (command.size < 6 || command[0] != 0x00.toByte() ||
            command[1] != 0xA4.toByte() || command[2] != 0x04.toByte()
        ) {
            return false
        }
        val aidLength = command[4].toInt() and 0xff
        if (aidLength != aid.size || command.size < 5 + aidLength) return false
        return command.copyOfRange(5, 5 + aidLength).contentEquals(aid)
    }

    fun isReadCodeApdu(command: ByteArray): Boolean =
        command.contentEquals(readCodeApdu())

    fun successResponse(): ByteArray = successStatus.copyOf()

    fun isSuccessfulResponse(response: ByteArray): Boolean =
        response.size >= successStatus.size &&
            response.copyOfRange(response.size - successStatus.size, response.size)
                .contentEquals(successStatus)

    fun notFoundResponse(): ByteArray = byteArrayOf(0x6A, 0x82.toByte())

    fun parseCodeResponse(response: ByteArray): String? {
        if (response.size <= successStatus.size || !isSuccessfulResponse(response)) return null
        val code = String(
            response.copyOfRange(0, response.size - 2),
            StandardCharsets.US_ASCII,
        )
        return code.takeIf { it.matches(Regex("[a-f0-9]{10}")) }
    }

    fun codeResponse(code: String): ByteArray? {
        if (!code.matches(Regex("[a-f0-9]{10}"))) return null
        return code.toByteArray(StandardCharsets.US_ASCII) + successStatus
    }
}

object ActiveInteractionCode {
    @Volatile
    private var activeCode: String? = null

    @Volatile
    private var expiresAtEpochMillis: Long = 0

    @Synchronized
    fun activate(code: String, expiresAtEpochMillis: Long) {
        activeCode = code
        this.expiresAtEpochMillis = expiresAtEpochMillis
    }

    @Synchronized
    fun consume(nowEpochMillis: Long = System.currentTimeMillis()): String? {
        val code = activeCode
        val expiresAt = expiresAtEpochMillis
        activeCode = null
        expiresAtEpochMillis = 0
        return code?.takeIf { expiresAt > nowEpochMillis }
    }

    @Synchronized
    fun isActive(nowEpochMillis: Long = System.currentTimeMillis()): Boolean {
        if (expiresAtEpochMillis <= nowEpochMillis) {
            activeCode = null
            expiresAtEpochMillis = 0
            return false
        }
        return activeCode != null
    }

    @Synchronized
    fun clear() {
        activeCode = null
        expiresAtEpochMillis = 0
    }
}
