import { BadGatewayException } from '@nestjs/common';
import { ImageStorage, type UploadLink } from '../src/images/image-storage.js';

/** In-memory image store: tests "upload" by adding to `files`. */
export class FakeImageStorage extends ImageStorage {
  files = new Set<string>();
  failing = false;
  links: string[] = [];

  createUploadLink(publicId: string): UploadLink {
    this.links.push(publicId);
    return {
      uploadUrl: 'https://upload.test/image',
      fields: {
        api_key: 'key',
        timestamp: 1,
        public_id: publicId,
        overwrite: 'false',
        signature: 'sig',
      },
    };
  }

  exists(publicId: string) {
    return this.check(() => this.files.has(publicId));
  }

  delete(publicId: string) {
    return this.check(() => void this.files.delete(publicId));
  }

  private async check<T>(action: () => T): Promise<T> {
    if (this.failing)
      throw new BadGatewayException('The image storage is not available');
    return action();
  }
}
