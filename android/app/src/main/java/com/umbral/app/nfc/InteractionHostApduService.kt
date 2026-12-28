package com.umbral.app.nfc

import android.nfc.cardemulation.HostApduService
import android.os.Bundle

class InteractionHostApduService : HostApduService() {
    private var aidSelected = false

    override fun processCommandApdu(commandApdu: ByteArray, extras: Bundle?): ByteArray {
        if (InteractionNfcProtocol.isSelectAidApdu(commandApdu)) {
            aidSelected = true
            return InteractionNfcProtocol.successResponse()
        }
        if (aidSelected && InteractionNfcProtocol.isReadCodeApdu(commandApdu)) {
            val code = ActiveInteractionCode.consume()
                ?: return InteractionNfcProtocol.notFoundResponse()
            return InteractionNfcProtocol.codeResponse(code)
                ?: InteractionNfcProtocol.notFoundResponse()
        }
        return InteractionNfcProtocol.notFoundResponse()
    }

    override fun onDeactivated(reason: Int) {
        aidSelected = false
    }
}
