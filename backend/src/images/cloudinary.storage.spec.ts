import { v2 as cloudinary } from 'cloudinary';
import { CloudinaryStorage } from './cloudinary.storage.js';

vi.mock('cloudinary', () => ({
  v2: {
    config: vi.fn(),
    utils: { api_sign_request: vi.fn(() => 'signed') },
    api: { resource: vi.fn() },
    uploader: { destroy: vi.fn() },
  },
}));

const env = {
  CLOUDINARY_CLOUD_NAME: 'demo',
  CLOUDINARY_API_KEY: 'key',
  CLOUDINARY_API_SECRET: 'secret',
};

describe('CloudinaryStorage', () => {
  const storage = new CloudinaryStorage();

  beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(process.env, env);
  });

  afterAll(() => {
    for (const key of Object.keys(env)) delete process.env[key];
  });

  it('signs an upload for one file name with overwrite off', () => {
    const link = storage.createUploadLink('products/1/abc');
    expect(link.uploadUrl).toBe(
      'https://api.cloudinary.com/v1_1/demo/image/upload',
    );
    expect(link.fields).toMatchObject({
      api_key: 'key',
      public_id: 'products/1/abc',
      overwrite: 'false',
      signature: 'signed',
    });
    expect(cloudinary.utils.api_sign_request).toHaveBeenCalledWith(
      {
        public_id: 'products/1/abc',
        timestamp: link.fields.timestamp,
        overwrite: 'false',
      },
      'secret',
    );
  });

  it('never puts the secret in the link', () => {
    expect(
      JSON.stringify(storage.createUploadLink('products/1/abc')),
    ).not.toContain('secret');
  });

  it('answers 503 when it is not configured', async () => {
    delete process.env.CLOUDINARY_API_SECRET;
    expect(() => storage.createUploadLink('x')).toThrow(/not configured/);
    await expect(storage.exists('x')).rejects.toThrow(/not configured/);
    await expect(storage.delete('x')).rejects.toThrow(/not configured/);
  });

  describe('exists', () => {
    it('is true when Cloudinary finds the file', async () => {
      vi.mocked(cloudinary.api.resource).mockResolvedValue({});
      await expect(storage.exists('a')).resolves.toBe(true);
    });

    it('is false on a 404', async () => {
      vi.mocked(cloudinary.api.resource).mockRejectedValue({
        error: { http_code: 404 },
      });
      await expect(storage.exists('a')).resolves.toBe(false);
    });

    it('fails on any other error', async () => {
      vi.mocked(cloudinary.api.resource).mockRejectedValue({
        error: { http_code: 500 },
      });
      await expect(storage.exists('a')).rejects.toThrow(/not available/);
    });
  });

  describe('delete', () => {
    it('succeeds when the file is deleted or already gone', async () => {
      vi.mocked(cloudinary.uploader.destroy).mockResolvedValueOnce({
        result: 'ok',
      });
      await expect(storage.delete('a')).resolves.toBeUndefined();
      vi.mocked(cloudinary.uploader.destroy).mockResolvedValueOnce({
        result: 'not found',
      });
      await expect(storage.delete('a')).resolves.toBeUndefined();
    });

    it('fails on any other answer or error', async () => {
      vi.mocked(cloudinary.uploader.destroy).mockResolvedValueOnce({
        result: 'error',
      });
      await expect(storage.delete('a')).rejects.toThrow(/not available/);
      vi.mocked(cloudinary.uploader.destroy).mockRejectedValueOnce(
        new Error('network'),
      );
      await expect(storage.delete('a')).rejects.toThrow(/not available/);
    });
  });
});
