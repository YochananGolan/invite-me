import nodemailer from 'nodemailer'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const { name, email, message } = req.body || {}
  if (
    typeof name !== 'string' ||
    !name.trim() ||
    name.length > 200 ||
    typeof email !== 'string' ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.length > 254 ||
    typeof message !== 'string' ||
    !message.trim() ||
    message.length > 5000
  ) {
    return res.status(400).json({ error: 'Missing fields' })
  }

  try {
    if (!process.env.EMAIL_HOST || !process.env.EMAIL_USER || !process.env.EMAIL_PASS)
      return res.status(503).json({ error: 'CONTACT_NOT_CONFIGURED' })
    const port = Number(process.env.EMAIL_PORT || 465)
    const transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST, // e.g. smtp.gmail.com
      port,
      secure: port === 465,
      connectionTimeout: 10000,
      socketTimeout: 10000,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    })

    await transporter.sendMail({
      from: `Meet-M <${process.env.EMAIL_USER}>`,
      to: process.env.CONTACT_TO || 'gyapps1@gmail.com',
      replyTo: email,
      subject: 'פניה מאתר Meet-M',
      text: `שם: ${name}\nאימייל: ${email}\n\n${message}`,
    })

    return res.status(200).json({ success: true })
  } catch (e) {
    console.error('Email send failed', { code: e?.code })
    return res.status(500).json({ error: 'Failed to send email' })
  }
}
