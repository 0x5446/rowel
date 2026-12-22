/// Ask for an App Store rating only after the app has actually done its job.
///
/// Answering a permission prompt from a phone is the moment Rowel exists for,
/// so counting successful remote approvals — and waiting until the third one —
/// means nobody is asked before they have seen the product work. At most once
/// per marketing version; Apple enforces its own annual cap on top.

import Foundation
#if canImport(StoreKit) && canImport(UIKit)
import StoreKit
import UIKit
#endif

@MainActor
public final class ReviewPrompt {
    public static let threshold = 3

    private let defaults: UserDefaults
    private let currentVersion: String
    private let request: @MainActor () -> Void

    private enum Keys {
        static let count = "rowel.review.approvals"
        static let promptedVersion = "rowel.review.promptedVersion"
    }

    public init(
        defaults: UserDefaults = .standard,
        currentVersion: String? = nil,
        request: (@MainActor () -> Void)? = nil
    ) {
        self.defaults = defaults
        self.currentVersion = currentVersion
            ?? (Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0")
        self.request = request ?? ReviewPrompt.askSystem
    }

    /// Record one remote approval that the machine accepted.
    /// - Returns: true when this call asked the system to show the rating prompt.
    @discardableResult
    public func recordApproval() -> Bool {
        let count = defaults.integer(forKey: Keys.count) + 1
        defaults.set(count, forKey: Keys.count)
        guard count >= ReviewPrompt.threshold else { return false }
        guard defaults.string(forKey: Keys.promptedVersion) != currentVersion else { return false }
        defaults.set(currentVersion, forKey: Keys.promptedVersion)
        request()
        return true
    }

    private static func askSystem() {
        #if canImport(StoreKit) && canImport(UIKit)
        // Brief pause so the approval card clears before the system sheet rises.
        Task { @MainActor in
            try? await Task.sleep(for: .milliseconds(1200))
            guard let scene = UIApplication.shared.connectedScenes
                .compactMap({ $0 as? UIWindowScene })
                .first(where: { $0.activationState == .foregroundActive })
            else { return }
            StoreKit.AppStore.requestReview(in: scene)
        }
        #endif
    }
}
