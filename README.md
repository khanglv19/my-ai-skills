# My AI Skills

Bộ skill cá nhân. GitHub Action tự lấy bản mới từ các repo gốc vào 8:17 sáng thứ Hai hằng tuần (giờ Việt Nam).

| Plugin | Nguồn | Lấy gì |
|---|---|---|
| `grill` | [mattpocock/skills](https://github.com/mattpocock/skills) | `grill-me`, `grilling` |
| `superpowers` | [obra/superpowers](https://github.com/obra/superpowers) | Tất cả skill |
| `find-skills` | [vercel-labs/skills](https://github.com/vercel-labs/skills) | `find-skills` |
| `benjitaylor` | [benjitaylor/skills](https://github.com/benjitaylor/skills) | Tất cả skill |
| `vercel` | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) | Tất cả skill |

## Thiết lập

1. Tạo repo GitHub trống tên `my-ai-skills`, rồi chạy trong thư mục này:

   ```bash
   git init -b main
   git add -A
   git commit -m "Initial commit"
   git remote add origin https://github.com/<tên-bạn>/my-ai-skills.git
   git push -u origin main
   ```

2. Trên GitHub, mở **Actions > Sync skills > Run workflow** để chạy thử. Nếu `git push` báo lỗi quyền, vào **Settings > Actions > General > Workflow permissions** và chọn **Read and write permissions**.

### Claude và Claude Code

Vào **Customize > Plugins > Add > Add marketplace**, nhập `<tên-bạn>/my-ai-skills`. Thêm các plugin bạn cần, rồi bật **Sync automatically**. Repo private cần kết nối GitHub và cấp quyền cho Claude GitHub App.

Claude Code đăng nhập cùng tài khoản sẽ tự nhận các plugin này.

### Codex, Cursor, Antigravity, Grok Build...

```bash
npx skills add <tên-bạn>/my-ai-skills -g
```

Cập nhật: `npx -y skills update -g -y`

## Đổi danh sách

Sửa `skills.config.json` rồi push lên `main`, Action sẽ tự chạy.

- `plugin`: tên nhóm, chữ thường không dấu.
- `path`: thư mục chứa các skill trong repo gốc, `.` nếu nằm ngay ở gốc.
- `skills`: `"*"` để lấy tất cả, hoặc danh sách tên thư mục.
- `ref` (tùy chọn): nhánh hoặc tag muốn dùng.

Skill tự viết: tạo `plugins/<tên>/.claude-plugin/plugin.json` (có `name` và `description`) và `plugins/<tên>/skills/<tên-skill>/SKILL.md`. Script không sửa plugin này và tự đưa vào marketplace.

Đừng sửa trực tiếp skill lấy từ repo gốc, vì lần đồng bộ sau sẽ ghi đè.

## Lưu ý

- Bản mới được đưa vào thẳng mà không chờ duyệt. Xem thay đổi trong lịch sử commit; muốn dừng thì tắt workflow trong tab Actions.
- Plugin `superpowers` ở đây chỉ gồm skill, không có hook khởi động của bản chính thức. Đừng cài cả hai trong Claude Code.
- `skills.lock.json` ghi lại commit gốc của từng nguồn.
- Với repo công khai, GitHub tắt lịch chạy sau 60 ngày repo không có hoạt động. Khi đó, bật lại trong tab Actions.

## Giấy phép

Mỗi skill thuộc về tác giả gốc, theo file `LICENSE` trong từng plugin hoặc trong thư mục skill (nếu có). `vercel-labs/agent-skills` ghi giấy phép MIT trong README. Stageshow có kèm icon ứng dụng của bên thứ ba không thuộc giấy phép MIT, xem `NOTICE.md` của skill đó trước khi chia sẻ công khai.
