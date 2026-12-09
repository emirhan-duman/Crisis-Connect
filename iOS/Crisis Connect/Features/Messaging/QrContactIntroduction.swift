import Foundation
import CryptoKit

/// Byte-compatible with Android's QR introduction. The capability authorizes an add,
/// while the relay envelope independently authenticates the sender's account/key.
enum QrContactIntroduction {
    /// Shared identity-pinning guard used by both QR introductions and central contact persistence.
    /// Never allows silently replacing a contact's pinned account or public key.
    static func canBindIdentity(existing: ContactRecord, peerUid: String?, peerPublicKey: String?) -> Bool {
        let incomingUid = (peerUid ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let incomingKey = (peerPublicKey ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        if let pinned = existing.peerUid, !pinned.isEmpty, !incomingUid.isEmpty, pinned != incomingUid {
            return false
        }
        if let pinned = existing.peerPublicKey, !pinned.isEmpty, !incomingKey.isEmpty, pinned != incomingKey {
            return false
        }
        return true
    }

    static func resolve(
        sender: String, owner: String, publicKey: String, payload: [String: Any]?,
        existing: ContactRecord?, activeQrKeyBase64: String?, fallbackName: String,
        knownPeerIsChild: Bool = false, knownPeerPhotoURL: String? = nil,
        now: Date = Date()
    ) -> ContactRecord? {
        let code = (payload?["rsc"] as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let proof = payload?["binding"] as? String ?? ""
        guard !sender.isEmpty, sender != owner, !publicKey.isEmpty, !code.isEmpty, code.utf16.count <= 128 else { return nil }
        if let existing, !canBindIdentity(existing: existing, peerUid: sender, peerPublicKey: publicKey) {
            return nil
        }
        // A new live QR must never rebind an unrelated old contact (even one with no stored key)
        // by session-code collision. Existing contacts may only be healed with their own paired key.
        let pairedKey = existing.flatMap { $0.offlineKeyVersion >= 2 && !$0.aesKeyBase64.isEmpty ? $0.aesKeyBase64 : nil }
        let candidateKey = existing != nil ? pairedKey : activeQrKeyBase64
        let key = candidateKey.flatMap { Data(base64Encoded: $0) }
        let proven = key.map { $0.count == 32 && ContactIdentityBinding.verify(
            proof: proof, key: SymmetricKey(data: $0), uid: sender, sessionCode: code, publicKey: publicKey
        ) } ?? false
        if !proven {
            return existing.flatMap { $0.peerUid == sender && $0.peerPublicKey == publicKey ? $0 : nil }
        }
        if var existing {
            existing.peerUid = sender
            existing.peerPublicKey = publicKey
            if existing.remoteSessionCode?.isEmpty != false { existing.remoteSessionCode = code }
            return existing
        }
        let suppliedName = (payload?["name"] as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        return ContactRecord(
            id: BroadcastSessionId.fromRawIdentifier(sender),
            name: suppliedName.isEmpty ? fallbackName : String(suppliedName.prefix(120)),
            broadcastId: "", sessionCode: InternetConversation.pairId(sender, owner),
            remoteSessionCode: code, aesKeyBase64: "", offlineKeyVersion: 1,
            preferredTransport: .legacyBroadcast, peerUid: sender, peerPublicKey: publicKey,
            peerPhotoUrl: knownPeerPhotoURL, peerIsChild: knownPeerIsChild,
            createdAt: now, lastUpdated: now
        )
    }
}
