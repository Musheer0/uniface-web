import "server-only";

import nodemailer from "nodemailer";
import { eq } from "drizzle-orm";

import { db } from "@/db/drizzle";
import { user } from "@/db/schema";
import { DOWNLOAD_URL_EXPIRES_IN } from "@/lib/constants";

const appUrl = () =>
  (process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/+$/, "");

const hours = () => Math.round(DOWNLOAD_URL_EXPIRES_IN / 3600);

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char] ?? char,
  );

const getRecipient = async (userId: string) => {
  const [row] = await db
    .select({ email: user.email, name: user.name })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return row ?? null;
};

const layout = (title: string, body: string) => `
  <div style="font-family:Arial,Helvetica,sans-serif;background:#f5f5f5;padding:32px 12px;">
    <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:12px;padding:32px;">
      <h1 style="margin:0 0 16px;font-size:20px;color:#111;">${escapeHtml(title)}</h1>
      ${body}
      <p style="margin:24px 0 0;font-size:12px;color:#888;">Blurfield · This is an automated message.</p>
    </div>
  </div>
`;

const button = (label: string, url: string) =>
  `<a href="${escapeHtml(url)}" style="display:inline-block;padding:12px 24px;border-radius:8px;background:#111;color:#fff;text-decoration:none;font-weight:600;font-size:14px;">${escapeHtml(label)}</a>`;

const send = async (to: string, subject: string, html: string, text: string) => {
  const account = process.env.GMAIL_USER;
  const password = process.env.GMAIL_APP_PASSWORD;
  if (!account || !password) {
    console.warn("[email] GMAIL_USER / GMAIL_APP_PASSWORD are not set — skipping email");
    return;
  }

  const transport = nodemailer.createTransport({
    service: "gmail",
    auth: { user: account, pass: password },
  });

  try {
    await transport.sendMail({
      from: `"Blurfield" <${account}>`,
      to,
      subject,
      text,
      html,
    });
  } catch (error) {
    // Email is best-effort: a delivery failure must never fail a generation.
    console.error(`[email] Failed to send "${subject}" to ${to}:`, error);
  }
};

export const sendVideoSuccessEmail = async ({
  userId,
  generationId,
  downloadUrl,
}: {
  userId: string;
  generationId: string;
  downloadUrl: string;
}) => {
  const recipient = await getRecipient(userId);
  if (!recipient) {
    console.warn(`[email] No user found for ${userId} — skipping success email`);
    return;
  }

  const statusUrl = `${appUrl()}/generations/status/${encodeURIComponent(generationId)}`;
  const body = `
    <p style="margin:0 0 16px;font-size:14px;color:#444;">Hi ${escapeHtml(recipient.name || "there")},</p>
    <p style="margin:0 0 24px;font-size:14px;color:#444;">Your video has been processed successfully. You can download it below.</p>
    <p style="margin:0 0 24px;">${button("Download video", downloadUrl)}</p>
    <p style="margin:0 0 8px;font-size:12px;color:#888;">The download link expires in ${hours()} hours.</p>
    <p style="margin:0;font-size:12px;color:#888;">View generation status: <a href="${escapeHtml(statusUrl)}">${escapeHtml(statusUrl)}</a></p>
  `;

  await send(
    recipient.email,
    "Your blurred video is ready",
    layout("Your blurred video is ready", body),
    `Your video is ready.\nDownload: ${downloadUrl}\nStatus: ${statusUrl}\nThis link expires in ${hours()} hours.`,
  );
};

export const sendVideoFailureEmail = async ({
  userId,
  generationId,
  failureReason,
}: {
  userId: string;
  generationId: string;
  failureReason: string;
}) => {
  const recipient = await getRecipient(userId);
  if (!recipient) {
    console.warn(`[email] No user found for ${userId} — skipping failure email`);
    return;
  }

  const statusUrl = `${appUrl()}/generations/status/${encodeURIComponent(generationId)}`;
  const body = `
    <p style="margin:0 0 16px;font-size:14px;color:#444;">Hi ${escapeHtml(recipient.name || "there")},</p>
    <p style="margin:0 0 16px;font-size:14px;color:#444;">We couldn't process your video. Your source file was not affected and you can try again.</p>
    <p style="margin:0 0 24px;font-size:13px;color:#b91c1c;">${escapeHtml(failureReason)}</p>
    <p style="margin:0;">${button("View generation status", statusUrl)}</p>
  `;

  await send(
    recipient.email,
    "Video processing failed",
    layout("Video processing failed", body),
    `We couldn't process your video.\n${failureReason}\nStatus: ${statusUrl}`,
  );
};
