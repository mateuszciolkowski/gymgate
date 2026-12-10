import { z } from "zod";

// Default zod messages ("Invalid input: expected string, received number", ...) reach users through
// validation `details` and sync rejections: make them Polish. Explicit messages in schemas win over this.
z.config(z.locales.pl());
