'use client';

import React, { useState } from 'react';
import { ApiError, apiClient, type WebApiClient } from '@/lib/api/client';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface ContactFormProps {
  api?: Pick<WebApiClient, 'submitContact'>;
}

export function ContactForm({ api = apiClient }: ContactFormProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [status, setStatus] = useState<{ type: 'success' | 'warning' | 'error'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (trimmedName.length < 1 || trimmedName.length > 100) {
      setStatus({ type: 'error', text: 'Name must be between 1 and 100 characters.' });
      return;
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setStatus({ type: 'error', text: 'Please enter a valid email address.' });
      return;
    }
    if (trimmedMessage.length < 1 || trimmedMessage.length > 2000) {
      setStatus({ type: 'error', text: 'Message must be between 1 and 2000 characters.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.submitContact({
        name: trimmedName,
        email: trimmedEmail,
        message: trimmedMessage,
        website,
      });

      if (res.emailed) {
        setStatus({ type: 'success', text: 'Message sent! Thank you for reaching out.' });
      } else {
        setStatus({ type: 'warning', text: 'Saved, but the e-mail could not be sent.' });
      }
      setName('');
      setEmail('');
      setMessage('');
      setWebsite('');
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setStatus({ type: 'error', text: 'Too many messages, try later.' });
      } else if (err instanceof ApiError) {
        setStatus({ type: 'error', text: err.message });
      } else {
        setStatus({ type: 'error', text: 'Unable to send message right now.' });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div>
        <label htmlFor="contact-name" className="block text-sm font-medium text-slate-700">
          Name
        </label>
        <input
          id="contact-name"
          name="name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={100}
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          placeholder="Your name"
        />
      </div>

      <div>
        <label htmlFor="contact-email" className="block text-sm font-medium text-slate-700">
          Email
        </label>
        <input
          id="contact-email"
          name="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          placeholder="you@example.com"
        />
      </div>

      <div>
        <label htmlFor="contact-message" className="block text-sm font-medium text-slate-700">
          Message
        </label>
        <textarea
          id="contact-message"
          name="message"
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={2000}
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          placeholder="Write your message..."
        />
      </div>

      {/* Hidden spam honeypot field */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="contact-website">Website</label>
        <input
          id="contact-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      {status && (
        <p
          role="alert"
          className={
            status.type === 'success'
              ? 'rounded-md bg-green-50 p-3 text-sm text-green-800'
              : status.type === 'warning'
                ? 'rounded-md bg-amber-50 p-3 text-sm text-amber-800'
                : 'rounded-md bg-red-50 p-3 text-sm text-red-700'
          }
        >
          {status.text}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
      >
        {submitting ? 'Sending...' : 'Send Message'}
      </button>
    </form>
  );
}
