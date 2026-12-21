import { Module } from '@nestjs/common';
import { CloudinaryStorage } from './cloudinary.storage.js';
import { ImageStorage } from './image-storage.js';
import { ImagesController } from './images.controller.js';
import { ImagesService } from './images.service.js';

@Module({
  controllers: [ImagesController],
  providers: [
    ImagesService,
    { provide: ImageStorage, useClass: CloudinaryStorage },
  ],
  exports: [ImageStorage],
})
export class ImagesModule {}
