# Hướng dẫn chạy VinaTime Precision trên Android Studio

Dự án này đã được cấu hình sẵn để chuyển đổi thành ứng dụng Android sử dụng **Capacitor**.

## Các bước chuẩn bị trên máy tính của bạn:
1.  **Cài đặt Node.js:** (Tải từ nodejs.org)
2.  **Cài đặt Android Studio:** Thiết lập đầy đủ Android SDK.

## Quy trình khởi tạo (Chỉ thực hiện 1 lần đầu):
1.  Mở thư mục dự án trong Terminal.
2.  Cài đặt thư viện: `npm install`
3.  Tạo bản build web: `npm run build`
4.  Thêm nền tảng Android: `npx cap add android`

## Quy trình chạy dự án trong Android Studio:
Mỗi khi bạn muốn cập nhật code hoặc build APK, hãy chạy 2 lệnh sau:

1.  **Đồng bộ mã nguồn:**
    ```bash
    npm run cap:sync
    ```
2.  **Mở Android Studio:**
    ```bash
    npm run cap:open
    ```

## Trong Android Studio:
1.  Đợi Gradle đồng bộ xong.
2.  Kết nối điện thoại Android qua USB (đã bật Developer Mode & USB Debugging).
3.  Nhấn nút **Run** (hình tam giác xanh) để chạy trực tiếp trên điện thoại.
4.  Để lấy file APK: Vào **Build > Build Bundle(s) / APK(s) > Build APK(s)**.

## QUAN TRỌNG: Để ứng dụng xuất hiện trong menu "Hỗ trợ" (Accessibility)

Để Android nhận diện được tính năng Auto Click, bạn **PHẢI** thực hiện các bước cấu hình Manifest này trong Android Studio (vì Capacitor không tự động thêm các dịch vụ đặc biệt):

### 1. Đăng ký Service trong `AndroidManifest.xml`
Mở file `android/app/src/main/AndroidManifest.xml`, tìm thẻ `<application>` và thêm đoạn mã sau vào **bên trong** thẻ đó:

```xml
<service
    android:name="com.vinatime.precision.AutoClickService"
    android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE"
    android:exported="false">
    <intent-filter>
        <action android:name="android.accessibilityservice.AccessibilityService" />
    </intent-filter>
    <meta-data
        android:name="android.accessibilityservice"
        android:resource="@xml/accessibility_service_config" />
</service>
```

### 2. Đăng ký Plugin trong `MainActivity.java`
Mở file `android/app/src/main/java/com/vinatime/precision/MainActivity.java` và chỉnh sửa như sau:

```java
package com.vinatime.precision;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Đăng ký Plugin AutoClicker
        registerPlugin(AutoClickerPlugin.class);
    }
}
```

### 3. Copy các file Native từ dự án này vào Android Studio
Bạn cần copy các file sau vào đúng vị trí tương ứng trong Android Studio:

- `android-implementation/java/com/vinatime/precision/AutoClickService.java` -> `android/app/src/main/java/com/vinatime/precision/AutoClickService.java`
- `android-implementation/java/com/vinatime/precision/AutoClickerPlugin.java` -> `android/app/src/main/java/com/vinatime/precision/AutoClickerPlugin.java`
- `android-implementation/res/xml/accessibility_service_config.xml` -> `android/app/src/main/res/xml/accessibility_service_config.xml`

---

## Hướng dẫn chạy dự án
... (phần hướng dẫn build cũ bên dưới)
