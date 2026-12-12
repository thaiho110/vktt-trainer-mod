# Nhật ký thay đổi

Mọi thay đổi đáng kể của mod Trainer. Tạo tự động bởi `tools/changelog.mjs` mỗi lần phát hành.
[English](CHANGELOG.md)

## 1.0.2 — 2026-12-12

### Tính năng mới

- Mod tự kiểm và cập nhật bản mới ngay trong game, có nút quay về bản trước (4303d7c)

## 1.0.1 — 2026-12-12

### Sửa lỗi

- Hỗ trợ game v0.3.3; báo khi chỉ nạp được một phần vật phẩm (thường do đang cài bản mod cũ) (116874c)

### Thay đổi khác

- Nhánh beta nhận mọi PR, main chỉ nhận bản phát hành; phát hành qua PR tự động; thêm Claude Code trên GitHub Actions (3aadf87)
- Approve the checks of the bot's release PRs (ab89a81)
- Drop the real-game validator job and the weekly run (3f275aa)

## 1.0.0 — 2026-12-12

### Tính năng mới

- **release:** Tự động tăng phiên bản và tạo nhật ký thay đổi song ngữ (Việt / Anh), đăng GitHub Release kèm tệp zip (52df638)

### Thay đổi khác

- Bản đầu tiên của mod Trainer cho Vạn Kiếp Tu Tiên: mod nhiều tệp trên API mod v1 và bộ giao diện của game, mỗi tính năng một bảng (tài nguyên, chỉ số, tu luyện, khởi đầu kiếp, linh căn, căn cốt, kinh mạch, vật phẩm, túi đồ, thần khí, linh bổ, pháp bảo Thủy/Băng, NPC) (062384d)
- Thêm CI: kiểm tra cú pháp và vật phẩm, thử nghiệm giả lập, chạy bộ kiểm tra thật của game (bd1f349)
- CI: nâng các action lên v7 (Node 20 đã ngừng hỗ trợ) (9b3720b)
- Công cụ game: chờ Chrome không giao diện tới 40 giây, báo lỗi rõ nếu không khởi động được (f01811c)
- README tiếng Việt và tiếng Anh, cảm ơn tác giả game và dẫn tới wiki của game (da6c336)
- **release:** Chỉ bản phát hành có phiên bản cao nhất được đánh dấu Latest (3de2193)

