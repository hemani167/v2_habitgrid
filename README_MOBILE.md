# How to Build the Android App (APK)

You have successfully converted your web app into a mobile project using Capacitor!
You have two options to build the APK file.

## Option 1: Build with GitHub Actions (Recommended)
**Use this if you don't have Android Studio or want to save disk space.**
We have set up an automatic build system for you.

1.  **Push your code to GitHub**:
    - Create a new repository on GitHub.
    - Push your project code there.
2.  **Wait for the Build**:
    - Go to the **Actions** tab in your GitHub repository.
    - You will see a workflow named "Build Android APK" running automatically.
    - Click on it and wait for it to finish (it takes about 5 minutes).
3.  **Download APK**:
    - Once finished, click on the workflow run.
    - Scroll down to the **Artifacts** section at the bottom.
    - Click on **app-debug** to download the zip file.
    - Extract the zip to get `app-debug.apk`.
4.  **Install on Phone**:
    - Send the `app-debug.apk` file to your phone (via WhatsApp, Drive, etc.).
    - Tap to install. You may need to enable "Install from unknown sources".

---

## Option 2: Build Locally (Requires Android Studio)
**Use this if you have Android Studio installed on your computer.**

### 1. Prerequisites
You need **Android Studio** installed: [https://developer.android.com/studio](https://developer.android.com/studio)

### 2. Open the Project
1. Open **Android Studio**.
2. Select **Open**.
3. Navigate to the `android` folder inside your project directory (`v2_habitgrid/android`) and open it.
   - Wait for Gradle sync to finish.

### 3. Build the APK
1. Go to: **Build** > **Build Bundle(s) / APK(s)** > **Build APK(s)**.
2. Wait for completion.
3. Click **locate** in the notification to find the APK file (`android/app/build/outputs/apk/debug/app-debug.apk`).

### Updating the App
If you make changes to your React code:
1. Run `npm run build`
2. Run `npx cap sync`
3. Push to GitHub (for Option 1) OR Re-build in Android Studio (for Option 2).
