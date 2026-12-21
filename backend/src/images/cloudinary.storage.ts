import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';
import { ImageStorage, type UploadLink } from './image-storage.js';

@Injectable()
export class CloudinaryStorage extends ImageStorage {
  private config() {
    const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } =
      process.env;
    if (
      !CLOUDINARY_CLOUD_NAME ||
      !CLOUDINARY_API_KEY ||
      !CLOUDINARY_API_SECRET
    ) {
      throw new ServiceUnavailableException('Cloudinary is not configured');
    }
    cloudinary.config({
      cloud_name: CLOUDINARY_CLOUD_NAME,
      api_key: CLOUDINARY_API_KEY,
      api_secret: CLOUDINARY_API_SECRET,
      secure: true,
    });
    return {
      cloudName: CLOUDINARY_CLOUD_NAME,
      apiKey: CLOUDINARY_API_KEY,
      apiSecret: CLOUDINARY_API_SECRET,
    };
  }

  createUploadLink(publicId: string): UploadLink {
    const { cloudName, apiKey, apiSecret } = this.config();
    // overwrite=false is part of the signature, so the link cannot replace a file.
    // Cloudinary also rejects a timestamp older than one hour.
    const timestamp = Math.round(Date.now() / 1000);
    const signed = {
      public_id: publicId,
      timestamp,
      overwrite: 'false' as const,
    };
    return {
      uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      fields: {
        api_key: apiKey,
        ...signed,
        signature: cloudinary.utils.api_sign_request(signed, apiSecret),
      },
    };
  }

  async exists(publicId: string): Promise<boolean> {
    this.config();
    try {
      await cloudinary.api.resource(publicId);
      return true;
    } catch (error) {
      if (httpCode(error) === 404) return false;
      throw unavailable(error);
    }
  }

  async delete(publicId: string): Promise<void> {
    this.config();
    try {
      const { result } = await cloudinary.uploader.destroy(publicId, {
        invalidate: true,
      });
      if (result !== 'ok' && result !== 'not found') {
        throw new Error(`Cloudinary answered "${result}"`);
      }
    } catch (error) {
      throw unavailable(error);
    }
  }
}

function httpCode(error: unknown): number | undefined {
  const e = error as { http_code?: number; error?: { http_code?: number } };
  return e?.http_code ?? e?.error?.http_code;
}

function unavailable(error: unknown) {
  if (error instanceof ServiceUnavailableException) return error;
  return new BadGatewayException('The image storage is not available');
}
