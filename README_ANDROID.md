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

---
**Lưu ý về "Auto Click":** Ứng dụng hiện tại chỉ hỗ trợ click bên trong giao diện web. Nếu bạn muốn click ra ngoài màn hình chính (Game, Shopee...), bạn cần tìm hiểu thêm về `AccessibilityService` trong Android Studio để lập trình thêm phần Native.
