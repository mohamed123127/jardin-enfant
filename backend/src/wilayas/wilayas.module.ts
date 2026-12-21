import { Module } from '@nestjs/common';
import { WilayasController } from './wilayas.controller.js';

@Module({ controllers: [WilayasController] })
export class WilayasModule {}
