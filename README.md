# Utpala POS - SUNMI V3 Integration

Utpala POS is a modern, native-integrated mobile Point of Sale (POS) system optimized specifically for the **SUNMI V3 handheld device**. This application allows operators to seamlessly issue parking tickets, scan barcodes, and print thermal receipts.

## 🚀 Key Features

*   **Native Thermal Printing**: Direct integration with the SUNMI V3's built-in 58mm thermal printer. No Android print dialogs—receipts print instantly and silently.
*   **Hardware Barcode Scanning**: Interfaces directly with the SUNMI V3's professional 2D hardware scanner. Pressing the physical orange buttons on the device automatically populates the vehicle number.
*   **Optimized UI**: Tailored specifically for the SUNMI V3's 5.5" (720x1440) portrait display, featuring enlarged touch targets for fast, one-handed operation.
*   **Offline First**: Built with an IndexedDB storage layer, ensuring the POS continues to work even in areas with poor connectivity.
*   **Shift & Rate Management**: Configure pricing tiers, manage operator shifts, and track cash/UPI payments natively.
*   **Full Exporting**: Export data to CSV or generate PDF reports.

## 📸 Screenshots

*(Add screenshots of the dashboard, issue ticket screen, and printed receipts here)*

## 🛠️ Technical Stack

*   **Framework**: Vanilla JS (ES6) + Vite 8
*   **Native Bridge**: Capacitor 8
*   **Hardware Interface**: Custom Java Plugin (`SunmiHardwarePlugin`)
*   **Styling**: Pure CSS (Glassmorphism design language)

## 📦 Installation & Setup

### Prerequisites
1.  **Node.js**: v22+
2.  **Android Studio**: For building the final APK
3.  **Java JDK**: Version 21 (configured for Capacitor)

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/thapaprogress/utpala_pos_printer.git
cd utpala_pos
npm install
```

### 2. Development (Web Browser)
To run the app locally in a web browser for UI testing:
```bash
npm run dev
```

### 3. Build & Sync with Android
When you are ready to build the app for the SUNMI V3:
```bash
# Build the production web assets
npm run build

# Sync the assets to the Android folder
npx cap sync android
```

### 4. Compile the APK
Navigate to the `android` directory and use Gradle to compile the debug APK:
```bash
cd android
# On Windows:
.\gradlew.bat assembleDebug

# On macOS/Linux:
./gradlew assembleDebug
```
The compiled APK will be located at:
`android/app/build/outputs/apk/debug/app-debug.apk`

### 5. Install on SUNMI V3
1. Enable **Developer Options** and **USB Debugging** on your SUNMI V3.
2. Connect the device to your computer via USB.
3. Install the APK via ADB:
```bash
adb install android/app/build/outputs/apk/debug/app-debug.apk
```
*Alternatively, transfer the APK file to the device via USB or Bluetooth and install it manually.*

## 🖨️ How the Hardware Integration Works

### Thermal Printing
The app uses a custom Capacitor plugin to query the `com.sunmi.permission.INNERPRINTER` permission. When the app detects it is on a SUNMI device, the `window.print()` command is routed through a hidden iframe to silently trigger the native Android print service, bypassing the system dialog.

### Hardware Scanner
A custom `BroadcastReceiver` (`SunmiScanReceiver.java`) listens for `com.sunmi.scanner.ACTION_DATA_CODE_RECEIVED` intents. When the physical trigger is pressed, the broadcasted data is intercepted and sent directly to the web view via Capacitor events, instantly populating the active input field.

---
**Designed for High-Performance Retail Environments**
