const express = require('express');
const multer = require('multer');
const OpenAI = require('openai');
const fs = require('fs');
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;

// ۱. تنظیمات API
const API_KEY = 'fm_5c13839f86e31b9e7bdbb7bcda3aef9f9598d88f12a9a2bb'; // کلید جدید شما

const openai = new OpenAI({
    apiKey: API_KEY,
    baseURL: 'https://freemodel.in/v1',
    defaultHeaders: {
        'Authorization': `Bearer ${API_KEY}`
    }
});

// ۲. مدیریت پوشه آپلود و تنظیمات Multer
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'uploads/'),
    filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`)
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 10 * 1024 * 1024 } // محدودیت ۱۰ مگابایت برای پایداری
});

// ۳. میان‌افزارها (Middlewares)
app.use(express.static('public'));
app.use(express.json());

// ۴. مسیر اصلی چت
app.post('/chat', upload.single('file'), async (req, res) => {
    try {
        const { message, selectedModel } = req.body;
        const file = req.file;

        if (!message && !file) {
            return res.status(400).json({ error: 'لطفاً پیام یا فایلی ارسال کنید.' });
        }

        // آماده‌سازی محتوا برای OpenAI
        let content = [];
        if (message) content.push({ type: "text", text: message });
        
                if (file) {
            // خواندن محتوای فایل متنی/کد به صورت متن
            const fileContent = fs.readFileSync(file.path, 'utf8');
            
            // اضافه کردن محتوای فایل به پیام ارسالی به هوش مصنوعی
            message = (message || '') + `\n\n--- محتوای فایل پیوست (${file.originalname}) ---\n` + fileContent;
            
            // به‌روزرسانی محتوای متن
            content = [{ type: "text", text: message }];
        }


        const response = await openai.chat.completions.create({
            model: selectedModel || 'Claude Haiku 5.5',
            messages: [{ role: "user", content: content }],
        });

        // پاکسازی فایل بعد از ارسال موفق
        if (file) fs.unlinkSync(file.path);

        res.json({ reply: response.choices[0].message.content });

    } catch (error) {
        console.error('❌ Error:', error.message);
        if (file && fs.existsSync(file.path)) fs.unlinkSync(file.path);
        res.status(error.status || 500).json({ error: error.message });
    }
});

app.listen(port, () => {
    console.log(`🚀 Server is running on port ${port}`);
});
