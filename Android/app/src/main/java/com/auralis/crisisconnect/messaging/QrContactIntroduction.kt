package com.auralis.crisisconnect.messaging

import com.auralis.crisisconnect.data.Contact
import org.json.JSONObject

/** Builds reciprocal contacts only from a proof of the QR capability or an existing pairing. */
internal object QrContactIntroduction {
    /**
     * Shared identity-pinning guard used by both reciprocal QR introductions and internet-only QR
     * fallbacks. Never replaces an existing contact's pinned account or public key.
     */
    fun canBindIdentity(existing: Contact, peerUid: String, peerPublicKey: String): Boolean {
        if (existing.peerUid.isNotBlank() && existing.peerUid != peerUid) return false
        if (existing.peerPublicKey.isNotBlank() && existing.peerPublicKey != peerPublicKey) return false
        return true
    }

    /**
     * Resolves an internet-only QR scan without a Bluetooth handshake.
     *
     * - Existing contacts with a pinned identity may only be refreshed if the uid and public key match.
     * - Legacy BLE-only contacts (blank peerUid/peerPublicKey) may only be healed if they already have
     *   a stored offline key matching [scannedQrKey]; otherwise an attacker who knows a short session
     *   code cannot take over the contact.
     * - Internet-only contacts never persist an unverified offline [scannedQrKey].
     */
    fun resolveInternetFallback(
        owner: String,
        peerUid: String,
        peerPublicKey: String,
        scannedQrKey: String,
        fallbackSessionCode: String,
        name: String?,
        fallbackName: String,
        peerIsChild: Boolean,
        existing: Contact?,
    ): Contact? {
        val uid = peerUid.trim()
        val key = peerPublicKey.trim()
        val qrKey = scannedQrKey.trim()
        if (uid.isBlank() || uid == owner.trim() || key.isBlank()) return null
        if (existing != null) {
            if (!canBindIdentity(existing, uid, key)) return null
            val alreadyPinnedSamePeer = existing.peerUid == uid && existing.peerPublicKey == key
            if (!alreadyPinnedSamePeer) {
                // Healing an older contact without a pinned internet identity requires possession of
                // that contact's own previously paired key; never accept an arbitrary key or blank key.
                if (existing.aesKey.isBlank() || qrKey.isBlank() || existing.aesKey.trim() != qrKey) {
                    return null
                }
            }
            return existing.copy(
                name = name?.takeIf { it.isNotBlank() } ?: existing.name,
                peerUid = uid,
                peerPublicKey = key,
                peerIsChild = peerIsChild,
                // Preserve any existing verified offline key, but never store an unverified QR key.
                aesKey = existing.aesKey,
            )
        }
        val conversationId = if (owner.trim().isNotEmpty()) {
            InternetConversation.pairId(owner.trim(), uid)
        } else {
            fallbackSessionCode.trim()
        }
        if (conversationId.isBlank()) return null
        return Contact(
            name = name?.takeIf { it.isNotBlank() } ?: fallbackName,
            aesKey = "",
            offlineKeyVersion = 1,
            verified = false,
            sessionCode = conversationId,
            peerUid = uid,
            peerPublicKey = key,
            peerIsChild = peerIsChild,
        )
    }

    fun resolve(
        sender: String,
        owner: String,
        publicKey: String,
        payload: JSONObject?,
        existing: Contact?,
        activeQrKey: String?,
        fallbackName: String,
        knownPeerIsChild: Boolean = false,
        knownPeerPhotoUrl: String = "",
    ): Contact? {
        val code = payload?.optString("rsc")?.trim().orEmpty()
        val proof = payload?.optString("binding").orEmpty()
        if (sender.isBlank() || sender == owner || publicKey.isBlank() || code.isBlank() || code.length > 128) return null
        if (existing != null && !canBindIdentity(existing, sender, publicKey)) return null
        // A matching short session code alone cannot rebind an older contact, even if it has no stored
        // offline key. Existing contacts may only be healed with their own paired key; activeQrKey
        // authorizes only brand-new reciprocal rows.
        val proofKey = if (existing != null) existing.aesKey.takeIf(String::isNotBlank) else activeQrKey
        val proven = proofKey != null && ContactIdentityBinding.verify(proof, proofKey, sender, code, publicKey)
        // Replays may arrive after the short-lived QR has closed. A pinned, unchanged
        // identity is already present: acknowledge it without changing the contact.
        if (!proven) return existing?.takeIf { it.peerUid == sender && it.peerPublicKey == publicKey }
        if (existing != null) return existing.copy(
            peerUid = sender,
            peerPublicKey = publicKey,
            remoteSessionCode = existing.remoteSessionCode.ifBlank { code },
            aesKey = existing.aesKey,
        )
        return Contact(
            name = payload?.optString("name")?.trim()?.take(120)?.takeIf(String::isNotBlank) ?: fallbackName,
            sessionCode = InternetConversation.pairId(sender, owner),
            // Internet-only reciprocal contacts have no verified BLE handshake; do not store an offline key.
            aesKey = "",
            offlineKeyVersion = 1,
            verified = false,
            remoteSessionCode = code,
            peerUid = sender,
            peerPublicKey = publicKey,
            peerIsChild = knownPeerIsChild,
            peerPhotoUrl = knownPeerPhotoUrl,
        )
    }
}
