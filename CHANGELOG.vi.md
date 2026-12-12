# Nhật ký thay đổi

Mọi thay đổi đáng kể của mod Trainer. Tạo tự động bởi `tools/changelog.mjs` mỗi lần phát hành.
[English](CHANGELOG.md)

## 1.0.3 — 2026-12-12

### Sửa lỗi

- Bỏ giới hạn số lượng; số lớn được viết gọn để không tràn khung (a4bf056)
- Bảng mod không còn nhảy ô nhập số trên màn hình nhỏ; nút đều hàng, nhập được 1.000.000 (40732a3)
- Keep cultivation numbers below the safe ceiling (a59fb42)
- Sửa số lỗi brings the cultivation multiplier back to its own cap (e385bc3)
- Cap amounts at 1 triệu tỷ to leave the game headroom; read "0,500" as a decimal (dbfa97f)
- Free amounts, steady panel layout; add the wiki (#9) (89833ff)

### Thay đổi khác

- Thêm wiki: hướng dẫn cài đặt, cách dùng từng bảng kèm ảnh, cập nhật và hỏi đáp (def739b)
- Describe free amounts and short numbers; new panel screenshots (46bcce1)
- CLAUDE.md states the 1e15 cap (af4e647)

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

