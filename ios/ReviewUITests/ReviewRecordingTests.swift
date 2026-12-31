import XCTest
import UIKit

/// Drives the real Peakly iOS UI for an App Review screen recording.
/// Does not launch the app itself: the host starts simctl recording on the
/// Home Screen, then this test taps the Peakly icon and walks the flow.
final class ReviewRecordingTests: XCTestCase {
    private let app = XCUIApplication(bundleIdentifier: "com.stormpeak.peakly")
    private let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    private let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")

    override func setUpWithError() throws {
        continueAfterFailure = false
        executionTimeAllowance = 60 * 12
        addUIInterruptionMonitor(withDescription: "System permissions") { alert in
            let deny = ["Don't Allow", "Don’t Allow", "Ask App Not to Track"]
            for title in deny where alert.buttons[title].exists {
                alert.buttons[title].tap()
                return true
            }
            if alert.buttons["Allow"].exists && alert.label.localizedCaseInsensitiveContains("location") {
                alert.buttons["Don't Allow"].exists ? alert.buttons["Don't Allow"].tap() : alert.buttons["Allow"].tap()
                return true
            }
            return false
        }
    }

    func testAppReviewWalkthrough() throws {
        let envEmail = ProcessInfo.processInfo.environment["REVIEW_EMAIL"] ?? ""
        let email = envEmail.isEmpty ? ReviewEmail.value : envEmail
        XCTAssertTrue(email.contains("@"), "REVIEW_EMAIL must be set by the host workflow")

        pause(2.0)
        launchFromHomeScreen()
        handleSystemAlerts()
        completeOnboardingPickingLAX()
        browseExplore()
        openDetailShowScoreForecastPrice()
        tapBookAndReturn()
        openProfile()
        requestMagicLink(email: email)
        waitForSignedIn(email: email)
        deleteAccount()
        pause(2.0)
    }

    // MARK: - Flow

    private func launchFromHomeScreen() {
        XCUIDevice.shared.press(.home)
        springboard.activate()
        pause(1.6)
        var icon = springboard.icons["Peakly"]
        if !icon.waitForExistence(timeout: 6) {
            // Stay on the first Home Screen page. A left swipe hid Peakly on
            // the previous take and the recording then opened from a later page.
            springboard.swipeRight()
            pause(0.8)
            icon = springboard.icons["Peakly"]
        }
        XCTAssertTrue(icon.waitForExistence(timeout: 8), "Peakly icon missing from the Home Screen")
        pause(1.2)
        // iOS 26 SpringBoard often exposes the Peakly icon with a zero frame, so
        // a direct icon tap does not land. Tap the visible Home Screen slot.
        if icon.isHittable {
            icon.tap()
        } else {
            springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.62, dy: 0.27)).tap()
        }
        if !app.wait(for: .runningForeground, timeout: 6) {
            XCUIDevice.shared.press(.home)
            springboard.activate()
            pause(0.8)
            if springboard.icons["Peakly"].exists && springboard.icons["Peakly"].isHittable {
                springboard.icons["Peakly"].tap()
            } else {
                springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.62, dy: 0.27)).tap()
            }
        }
        if !app.wait(for: .runningForeground, timeout: 6) {
            app.activate()
        }
        XCTAssertTrue(app.wait(for: .runningForeground, timeout: 20), "Peakly did not come to the foreground")
        pause(2.0)
    }

    private func completeOnboardingPickingLAX() {
        handleSystemAlerts()
        // Location is requested as soon as onboarding mounts. Deny it so the
        // airport grid appears, then pick LAX the way a reviewer would.
        _ = waitForAny(["Know when", "Get Started", "Pick a home airport", "Where do you fly"], timeout: 20)
        handleSystemAlerts()
        pause(1.6)

        let laxAlready = app.buttons.matching(NSPredicate(format: "label CONTAINS 'LAX'")).firstMatch
        if !laxAlready.waitForExistence(timeout: 3) {
            if app.buttons["Not your airport?"].exists || app.staticTexts["Not your airport?"].exists {
                tapContaining("Not your airport?")
                pause(1.2)
            } else if app.buttons["Set it manually"].exists || app.staticTexts["Set it manually"].exists {
                tapContaining("Set it manually")
                pause(1.2)
            }
        }

        let lax = firstExisting([
            app.buttons["LAX"],
            app.buttons.matching(NSPredicate(format: "label CONTAINS 'LAX'")).firstMatch,
            app.staticTexts["LAX"],
        ], timeout: 10)
        XCTAssertNotNil(lax, "LAX airport button missing")
        lax?.tap()
        pause(1.7)

        tapContaining("Get Started")
        pause(2.0)
        XCTAssertTrue(waitForAny(["Explore", "Skiing", "Beach", "View Details"], timeout: 20), "Explore did not appear after onboarding")
    }

    private func browseExplore() {
        dismissExplainerIfPresent()
        tapFilter("Skiing")
        pause(1.8)
        app.swipeUp()
        pause(1.6)
        tapFilter("Beach")
        pause(1.8)
        app.swipeUp()
        pause(1.6)
        tapFilter("Skiing")
        pause(1.5)
        waitForScore(timeout: 40)
        waitForPrice(timeout: 50)
        pause(1.8)
    }

    private func openDetailShowScoreForecastPrice() {
        if element(containing: "View Details").exists {
            tapContaining("View Details")
        } else {
            app.swipeUp()
            pause(0.6)
            // First venue card title area.
            app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.42)).tap()
        }
        pause(1.8)
        XCTAssertTrue(waitForAny(["7-Day Forecast", "This weekend", "Why this score"], timeout: 15), "Detail sheet missing score/forecast")
        waitForPrice(timeout: 25)
        pause(2.0)
        // Scroll so forecast + price are both on camera.
        app.swipeUp()
        pause(1.7)
    }

    private func tapBookAndReturn() {
        dismissKeyboard()
        let book = firstExisting([
            app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Flights'")).firstMatch,
            app.buttons.matching(NSPredicate(format: "label CONTAINS 'Book'")).firstMatch,
            app.staticTexts.matching(NSPredicate(format: "label == 'Book'")).firstMatch,
            app.links.matching(NSPredicate(format: "label CONTAINS 'Book'")).firstMatch,
        ], timeout: 8)
        if let book, book.exists {
            book.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        } else if element(containing: "Flights").exists {
            tapContaining("Flights")
        } else {
            tapContaining("Check flights")
        }
        pause(2.0)

        // Detail CTA opens the seller. Card Book is an <a>. Either way Safari
        // or an in-app browser should appear. Hold on the seller page so the
        // recording shows the outbound link, not just the app-switcher flash.
        let leftApp = safari.wait(for: .runningForeground, timeout: 10) || !app.staticTexts["7-Day Forecast"].exists
        if leftApp {
            pause(3.2)
        }
        app.activate()
        XCTAssertTrue(app.wait(for: .runningForeground, timeout: 10), "Did not return to Peakly after Book")
        pause(1.6)

        // Close the detail sheet if it is still up.
        if element(containing: "7-Day Forecast").exists {
            app.swipeDown()
            pause(0.8)
            if element(containing: "7-Day Forecast").exists {
                app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.08)).tap()
                pause(0.6)
            }
        }
    }

    private func openProfile() {
        tapContaining("Profile")
        pause(1.8)
        XCTAssertTrue(waitForAny(["Create account", "Save your spots", "Profile"], timeout: 12), "Profile did not open")
        pause(1.6)
    }

    private func requestMagicLink(email: String) {
        // Prefer the Profile Create account row. If the big Profile CTA is
        // showing, it opens the account sheet which has the same email field.
        if element(containing: "Create account").exists {
            let field = emailField()
            if field == nil {
                tapContaining("Create account")
                pause(1.4)
            }
        }
        guard let field = emailField() else {
            XCTFail("Email field not found on Profile / account sheet")
            return
        }
        field.tap()
        pause(0.6)
        // WKWebView often ignores XCUITest typeText, so paste the address.
        UIPasteboard.general.string = email
        field.press(forDuration: 1.1)
        if app.menuItems["Paste"].waitForExistence(timeout: 3) {
            app.menuItems["Paste"].tap()
        } else if app.buttons["Paste"].waitForExistence(timeout: 2) {
            app.buttons["Paste"].tap()
        } else {
            field.typeText(email)
        }
        pause(1.0)
        let pasted = ((field.value as? String) ?? "")
        if !pasted.contains("@") {
            field.tap()
            field.typeText(email)
            pause(0.8)
        }
        XCTAssertTrue(((field.value as? String) ?? "").contains("@") || app.staticTexts[email].exists, "Email was not entered")
        pause(0.6)
        // Dismiss the keyboard without closing the account sheet.
        if app.keyboards.buttons["Return"].exists {
            app.keyboards.buttons["Return"].tap()
        } else if app.keyboards.element.exists {
            app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.35)).tap()
        }
        pause(0.6)
        let send = app.buttons["Create account"].firstMatch
        XCTAssertTrue(send.waitForExistence(timeout: 6), "Create account send button missing")
        send.tap()
        pause(2.5)
        // Supabase rate-limits OTP mail. The previous take showed
        // "Too many sign-in emails" and never delivered a link.
        if element(containing: "Too many sign-in").exists || element(containing: "Wait a minute").exists {
            pause(70)
            if app.buttons["Create account"].firstMatch.exists {
                app.buttons["Create account"].firstMatch.tap()
                pause(2.5)
            }
        }
        let sent = waitForAny(["Check your email", "one-tap link", "magic link"], timeout: 25)
        XCTAssertTrue(sent, "Magic-link send was not confirmed on screen")
        // Host watches for this line, reads the inbox, and opens the real link.
        print("PEAKLY_REVIEW_EMAIL_SENT")
        fflush(stdout)
        pause(2.0)
    }

    private func waitForSignedIn(email: String) {
        let deadline = Date().addingTimeInterval(180)
        while Date() < deadline {
            handleSystemAlerts()
            if safari.state == .runningForeground {
                dismissSafariChrome()
                // Stay in Safari until the confirmation sheet finishes. Activating
                // Peakly immediately was interrupting the magic-link handoff.
                let open = safari.buttons["Open Peakly"].exists
                    || safari.links["Open Peakly"].exists
                    || safari.staticTexts["Open Peakly"].exists
                    || safari.staticTexts["You're confirmed"].exists
                if !open {
                    pause(1.5)
                    continue
                }
                pause(1.6)
                if safari.buttons["Open Peakly"].exists { safari.buttons["Open Peakly"].tap() }
                else if safari.links["Open Peakly"].exists { safari.links["Open Peakly"].tap() }
                else if safari.staticTexts["Open Peakly"].exists { safari.staticTexts["Open Peakly"].tap() }
                else { safari.coordinate(withNormalizedOffset: CGVector(dx: 0.50, dy: 0.78)).tap() }
                pause(2.0)
            }
            if app.state != .runningForeground {
                app.activate()
            }
            if element(containing: "Signed in as").exists
                || element(containing: "Delete account").exists
                || element(containing: "Your account is signed in").exists {
                if element(containing: "Close").exists { tapContaining("Close") }
                pause(1.8)
                if !element(containing: "Profile").exists { tapContaining("Profile") }
                pause(1.5)
                XCTAssertTrue(waitForAny(["Signed in as", "Delete account"], timeout: 12), "Signed-in Profile missing")
                pause(1.8)
                return
            }
            RunLoop.current.run(until: Date().addingTimeInterval(1.0))
        }
        XCTFail("Sign-in did not complete for \(email)")
    }

    private func deleteAccount() {
        if !element(containing: "Delete account").exists {
            tapContaining("Profile")
            pause(1.2)
            app.swipeUp()
            pause(0.8)
        }
        tapContaining("Delete account")
        pause(1.7)
        XCTAssertTrue(waitForAny(["Delete account?", "Type DELETE"], timeout: 8), "Delete confirm panel missing")

        let confirm = firstExisting([
            app.textFields["Type DELETE to confirm"],
            app.textFields.matching(NSPredicate(format: "placeholderValue CONTAINS 'DELETE'")).firstMatch,
            app.textFields.firstMatch,
        ], timeout: 6)
        XCTAssertNotNil(confirm, "DELETE confirm field missing")
        confirm?.tap()
        pause(0.4)
        confirm?.typeText("DELETE")
        pause(1.6)
        tapContaining("Permanently delete")
        pause(2.0)
        XCTAssertTrue(
            waitForAny(["have been deleted", "Create account", "Signed in as"], timeout: 20),
            "Delete account did not finish"
        )
        XCTAssertFalse(element(containing: "Signed in as").exists, "Still signed in after deletion")
        pause(2.0)
    }

    // MARK: - Helpers

    private func pause(_ seconds: TimeInterval) {
        RunLoop.current.run(until: Date().addingTimeInterval(seconds))
    }

    private func dismissSafariChrome() {
        for host in [safari, springboard] {
            for title in ["Don't Allow", "Don’t Allow"] where host.buttons[title].exists {
                host.buttons[title].tap()
                pause(0.5)
            }
            if host.buttons["Open"].exists {
                host.buttons["Open"].tap()
                pause(1.2)
            }
            if host.buttons["Close"].exists {
                host.buttons["Close"].tap()
                pause(0.4)
            }
        }
    }

    private func handleSystemAlerts() {
        let spring = springboard
        if spring.buttons["Open"].exists {
            spring.buttons["Open"].tap()
            pause(0.8)
        }
        for title in ["Don't Allow", "Don’t Allow", "Allow While Using App", "Allow Once", "Allow"] {
            if spring.buttons[title].exists {
                // Prefer Don't Allow for location/notifications so the rest of
                // the walkthrough stays on the manual path.
                if title.hasPrefix("Allow"), spring.buttons["Don't Allow"].exists {
                    spring.buttons["Don't Allow"].tap()
                } else if title.hasPrefix("Allow"), spring.buttons["Don’t Allow"].exists {
                    spring.buttons["Don’t Allow"].tap()
                } else {
                    spring.buttons[title].tap()
                }
                pause(0.6)
            }
        }
        // Nudge the interruption monitor without hitting a control.
        pause(0.3)
    }

    private func dismissExplainerIfPresent() {
        if element(containing: "How Peakly scores").exists {
            if app.buttons["Got it"].exists { app.buttons["Got it"].tap() }
            else if app.buttons["Dismiss"].exists { app.buttons["Dismiss"].tap() }
            else { tapContaining("Got it") }
            pause(0.8)
        }
    }

    private func waitForScore(timeout: TimeInterval) {
        let deadline = Date().addingTimeInterval(timeout)
        while Date() < deadline {
            let scored = app.staticTexts.matching(NSPredicate(format: "label MATCHES '^[0-9]{2,3}$'")).firstMatch
            if scored.exists { return }
            pause(1.0)
        }
    }

    private func waitForPrice(timeout: TimeInterval) {
        let deadline = Date().addingTimeInterval(timeout)
        while Date() < deadline {
            let priced = app.staticTexts.matching(NSPredicate(format: "label CONTAINS '$'")).firstMatch
            if priced.exists { return }
            pause(1.0)
        }
        // One pull-to-refresh if fares are still blank.
        app.swipeDown()
        pause(4.0)
    }

    private func emailField() -> XCUIElement? {
        let candidates: [XCUIElement] = [
            app.textFields["you@email.com"],
            app.textFields.matching(NSPredicate(format: "placeholderValue CONTAINS[c] 'email'")).firstMatch,
            app.textFields.firstMatch,
            app.webViews.textFields.firstMatch,
        ]
        for c in candidates where c.exists { return c }
        _ = app.textFields.firstMatch.waitForExistence(timeout: 4)
        return app.textFields.firstMatch.exists ? app.textFields.firstMatch : nil
    }

    @discardableResult
    private func waitForAny(_ labels: [String], timeout: TimeInterval) -> Bool {
        let deadline = Date().addingTimeInterval(timeout)
        while Date() < deadline {
            handleSystemAlerts()
            for label in labels where element(containing: label).exists { return true }
            pause(0.4)
        }
        return false
    }

    private func tapFilter(_ name: String) {
        dismissKeyboard()
        app.swipeDown()
        pause(0.5)
        let labeled = app.buttons["Filter by \(name)"]
        if labeled.waitForExistence(timeout: 3) {
            labeled.tap()
            return
        }
        let exact = app.buttons[name]
        if exact.waitForExistence(timeout: 2) {
            exact.tap()
            return
        }
        let text = app.staticTexts[name]
        if text.waitForExistence(timeout: 3) {
            text.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
            return
        }
        // Last resort: Beach sits immediately right of Skiing on the Explore header.
        if name == "Beach" {
            app.coordinate(withNormalizedOffset: CGVector(dx: 0.42, dy: 0.22)).tap()
        } else {
            tapContaining(name)
        }
    }

    private func dismissKeyboard() {
        if app.keyboards.element.exists {
            if app.buttons["Done"].exists { app.buttons["Done"].tap() }
            else if app.buttons["Return"].exists { app.buttons["Return"].tap() }
            else { app.swipeDown() }
            pause(0.4)
        }
        // Search overlay can open if a title containing "Beach" is tapped.
        if app.staticTexts.matching(NSPredicate(format: "label ENDSWITH ' spots'")).firstMatch.exists {
            app.swipeDown()
            pause(0.4)
        }
    }

    private func tapContaining(_ text: String, app target: XCUIApplication? = nil) {
        let host = target ?? app
        dismissKeyboard()
        let el = element(in: host, containing: text)
        XCTAssertTrue(el.waitForExistence(timeout: 10), "Missing UI: \(text)")
        el.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
    }

    private func element(containing text: String) -> XCUIElement {
        element(in: app, containing: text)
    }

    private func element(in host: XCUIApplication, containing text: String) -> XCUIElement {
        let pred = NSPredicate(format: "label CONTAINS[c] %@ OR value CONTAINS[c] %@", text, text)
        let queries: [XCUIElementQuery] = [
            host.buttons, host.staticTexts, host.links, host.textFields, host.otherElements,
        ]
        for q in queries {
            let match = q.matching(pred).firstMatch
            if match.exists { return match }
        }
        return host.descendants(matching: .any).matching(pred).firstMatch
    }

    private func firstExisting(_ elements: [XCUIElement], timeout: TimeInterval) -> XCUIElement? {
        let deadline = Date().addingTimeInterval(timeout)
        while Date() < deadline {
            for el in elements where el.exists { return el }
            pause(0.3)
        }
        return elements.first(where: { $0.exists })
    }
}
