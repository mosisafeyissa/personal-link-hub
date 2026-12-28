import nodemailer, { Transporter } from 'nodemailer';

export interface EmailProvider {
  send(to: string, subject: string, body: string, replyTo?: string): Promise<{ id: string }>;
}

export interface SmtpConfig {
  host: string;
  port: number;
  from: string;
}

export class SmtpEmailProvider implements EmailProvider {
  private readonly transporter: Transporter;
  private readonly from: string;

  constructor(config: SmtpConfig) {
    this.from = config.from;
    this.transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: false,
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 5000,
    });
  }

  async send(to: string, subject: string, body: string, replyTo?: string): Promise<{ id: string }> {
    const info = await this.transporter.sendMail({
      from: this.from,
      to,
      subject,
      text: body,
      ...(replyTo ? { replyTo } : {}),
    });
    return { id: info.messageId || 'sent' };
  }
}
