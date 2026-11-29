const express = require('express');
const multer = require('multer');
const OpenAI = require('openai');
const fs = require('fs');
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;

// ۱. ساخت خودکار پوشه آپلود
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
    console.log('✅ Folder "uploads" created.');
}

// تنظیمات ذخیره‌سازی فایل‌ها
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});
const upload = multer({ storage: storage });

// ۲. تنظیمات OpenAI با کلید جدید شما و ساختار هدر استاندارد
const NEW_API_KEY = 'fm_5c13839f86e31b9e7bdbb7bcda3aef9f9598d88f12a9a2bb';

const openai = new OpenAI({
    apiKey: NEW_API_KEY,
    baseURL: 'https://freemodel.in/v1',
    defaultHeaders: {
        'Authorization': `Bearer ${NEW_API_KEY}`
    }
});

app.use(express.static('public'));
app.use(express.json());

app.post('/chat', upload.single('file'), async (req, res) => {
    try {
        const { message, selectedModel } = req.body;
        const file = req.file;

        if (!message && !file) {
            return res.status(400).json({ error: 'پیامی یا فایلی ارسال نشده است.' });
        }

        let content = [{ type: "text", text: message || "" }];

        // اگر فایل آپلود شده باشد
        if (file) {
            content.push({
                type: "input_file",
                input_file: {
                    data: fs.readFileSync(file.path),
                    mime_type: file.mimetype
                }
            });
        }

        const response = await openai.chat.completions.create({
            model: selectedModel || 'Claude Haiku 5.5',
            messages: [{ role: "user", content: content }],
        });

        // حذف فایل از سرور بعد از ارسال پاسخ برای جلوگیری از پر شدن حافظه Render
        if (file) {
            fs.unlinkSync(file.path);
        }

        res.json({ reply: response.choices[0].message.content });

    } catch (error) {
        console.error('❌ API Error:', error.message);
        // اگر ارور 401 بود، پیام دقیق را به کاربر نشان بده
        res.status(error.status || 500).json({ error: error.message });
    }
});

app.listen(port, () => {
    console.log(`🚀 Server running at http://localhost:${port}`);
});
