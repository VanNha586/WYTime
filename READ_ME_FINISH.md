# Hướng dẫn hoàn tất tính năng Auto Click ngoài ứng dụng

Chào bạn! Để tính năng nhấp chuột thật sự hoạt động ngoài màn hình (vào Game, ứng dụng khác), bạn hãy thực hiện copy các file tôi vừa tạo vào đúng vị trí trong **Android Studio** nhé.

## Bước 1: Copy các file Java
Trong Android Studio, bạn hãy tìm đến thư mục:
`android/app/src/main/java/com/vinatime/precision/`

Hãy copy 2 file từ thư mục `android-implementation/java/com/vinatime/precision/` vào đó:
1. `AutoClickService.java`
2. `AutoClickerPlugin.java`

## Bước 2: Thêm cấu hình XML
Trong Android Studio, tìm thư mục `android/app/src/main/res/`.
1. Nếu chưa có thư mục `xml`, hãy tạo nó: Chuột phải vào `res` -> **New > Directory** -> đặt tên là `xml`.
2. Copy file `accessibility_service_config.xml` từ thư mục `android-implementation/res/xml/` vào đó.

## Bước 3: Đăng ký Service trong AndroidManifest.xml
Mở file `android/app/src/main/AndroidManifest.xml`.
Tìm thẻ `<application> ... </application>`.
Hãy dán đoạn mã sau vào **bên trong** thẻ `<application>` (thường là dán ở dưới cùng, trước khi đóng thẻ `</application>`):

```xml
<service
    android:name=".AutoClickService"
    android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE"
    android:exported="true">
    <intent-filter>
        <action android:name="android.view.accessibility.AccessibilityService" />
    </intent-filter>
    <meta-data
        android:name="android.view.accessibility.AccessibilityService"
        android:resource="@xml/accessibility_service_config" />
</service>
```

## Bước 4: Cấp quyền trên điện thoại (QUAN TRỌNG NHẤT)
Sau khi bạn Build APK và cài vào máy thành công:
1. Mở app lên.
2. Vào **Cài đặt (Settings)** của điện thoại.
3. Tìm **Hỗ trợ / Khả năng truy cập (Accessibility)**.
4. Tìm ứng dụng **VinaTime Precision** và bật **ON**.

---
**Lưu ý:** Nếu Android Studio báo lỗi chưa nhận diện `AutoClickerPlugin`, bạn hãy nhấn nút **Sync Project with Gradle Files** (hình con voi) để nó cập nhật nhé!
