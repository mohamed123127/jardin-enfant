import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'isPublic';

/**
 * Opens a route to everyone. Every other route needs an admin session.
 * A public route still sees the admin when there is one.
 */
export const Public = () => SetMetadata(IS_PUBLIC, true);
