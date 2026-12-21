export interface UploadLink {
  /** Where the dashboard sends the file (multipart POST). */
  uploadUrl: string;
  /** Form fields to send with the file, exactly as given. */
  fields: {
    api_key: string;
    timestamp: number;
    public_id: string;
    overwrite: 'false';
    signature: string;
  };
}

/** The image store. Cloudinary in production, a fake in tests. */
export abstract class ImageStorage {
  /** A signed, single-use upload for one new file name. */
  abstract createUploadLink(publicId: string): UploadLink;
  abstract exists(publicId: string): Promise<boolean>;
  /** Deleting a file that is already gone succeeds. */
  abstract delete(publicId: string): Promise<void>;
}
