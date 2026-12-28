package com.umbral.app.nfc

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class InteractionNfcProtocolTest {
    @Test
    fun selectCommandMatchesOnlyTheUmbralAid() {
        assertEquals(true, InteractionNfcProtocol.isSelectAidApdu(InteractionNfcProtocol.selectAidApdu()))
        assertEquals(false, InteractionNfcProtocol.isSelectAidApdu(byteArrayOf(0x00, 0xA4.toByte())))
    }

    @Test
    fun codeResponseContainsOnlyTheValidSingleUseCode() {
        val response = InteractionNfcProtocol.codeResponse("a1b2c3d4e5")

        assertEquals("a1b2c3d4e5", response?.let(InteractionNfcProtocol::parseCodeResponse))
        assertNull(InteractionNfcProtocol.codeResponse("not-a-code"))
    }

    @Test
    fun parserRejectsInvalidStatusAndMalformedPayload() {
        assertNull(InteractionNfcProtocol.parseCodeResponse(byteArrayOf(0x90.toByte(), 0x00)))
        assertNull(InteractionNfcProtocol.parseCodeResponse("a1b2c3d4e5".toByteArray() + byteArrayOf(0x6A, 0x82.toByte())))
        assertNull(InteractionNfcProtocol.parseCodeResponse("not-a-code".toByteArray() + byteArrayOf(0x90.toByte(), 0x00)))
    }

    @Test
    fun activeCodeExpiresAndCanOnlyBeConsumedOnce() {
        ActiveInteractionCode.activate("a1b2c3d4e5", 2_000)

        assertEquals("a1b2c3d4e5", ActiveInteractionCode.consume(nowEpochMillis = 1_000))
        assertNull(ActiveInteractionCode.consume(nowEpochMillis = 1_000))

        ActiveInteractionCode.activate("f1e2d3c4b5", 2_000)
        assertNull(ActiveInteractionCode.consume(nowEpochMillis = 2_000))
    }
}
