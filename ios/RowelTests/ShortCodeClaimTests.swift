/// A typed code is claimed on every relay this project runs.
///
/// A Mac in mainland China parks its code on relay.maodou.me, everyone else's
/// on the global relay, and the app cannot tell which from the code alone. So
/// it asks both at once and takes the one that has it.

import XCTest
@testable import Rowel

final class ShortCodeClaimTests: XCTestCase {
    private func bundle(on relay: String) -> PairingBundle {
        PairingBundle(relay: relay, device: "dev", key: "key", token: "t", name: "Mac")
    }

    private let expired = PairingError(reason: "That code has expired or was already used. Ask your Mac for a new one.")
    private let slowDown = PairingError(reason: "Too many attempts. Wait a minute and try again.")
    private let unreachable = PairingError(reason: "The relay couldn’t be reached (0).")

    func testBothKnownRelaysAreAsked() {
        XCTAssertEqual(knownRelayURLs, ["wss://rowel-relay.novabox.ai", "wss://relay.maodou.me"])
    }

    func testTheRelayHoldingTheCodeWins() async throws {
        let claimed = try await RelayDirectory.claimAnywhere(code: "ABCD-EFGH", relays: ["global", "china"]) { relay, _ in
            if relay == "china" { return self.bundle(on: "wss://relay.maodou.me") }
            throw self.expired
        }
        XCTAssertEqual(claimed.relay, "wss://relay.maodou.me")
    }

    func testOneRelayOutOfReachDoesNotSinkTheOther() async throws {
        let claimed = try await RelayDirectory.claimAnywhere(code: "ABCD-EFGH", relays: ["global", "china"]) { relay, _ in
            if relay == "global" { return self.bundle(on: "wss://rowel-relay.novabox.ai") }
            throw self.unreachable
        }
        XCTAssertEqual(claimed.relay, "wss://rowel-relay.novabox.ai")
    }

    func testWhenNoneHasItTheMostUsefulRefusalIsShown() async {
        func failure(_ errors: [String: PairingError]) async -> String? {
            do {
                _ = try await RelayDirectory.claimAnywhere(code: "X", relays: Array(errors.keys)) { relay, _ in throw errors[relay]! }
                return nil
            } catch {
                return (error as? PairingError)?.reason
            }
        }
        let a = await failure(["global": unreachable, "china": expired])
        XCTAssertEqual(a, expired.reason, "a relay this phone cannot see is not news; an expired code is")
        let b = await failure(["global": expired, "china": slowDown])
        XCTAssertEqual(b, slowDown.reason)
        let c = await failure(["global": unreachable, "china": unreachable])
        XCTAssertEqual(c, unreachable.reason)
    }
}
