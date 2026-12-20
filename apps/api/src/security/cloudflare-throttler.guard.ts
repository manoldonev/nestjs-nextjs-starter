import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';

@Injectable()
export class CloudflareThrottlerGuard extends ThrottlerGuard {
  // Behind Cloudflare and Render, req.ip is a proxy address. In production the
  // origin lock guarantees every request came through Cloudflare, so its
  // CF-Connecting-IP header is the real client address and safe to trust.
  protected async getTracker(req: Request): Promise<string> {
    const cfIp = req.headers['cf-connecting-ip'];
    if (process.env.NODE_ENV === 'production' && typeof cfIp === 'string') {
      return cfIp;
    }
    return req.ip ?? 'unknown';
  }
}
