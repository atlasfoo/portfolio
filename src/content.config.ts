import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import {
  blogPostSchema,
  certificationSchema,
  homeFileSchema,
  projectSchema,
} from './lib/content/schemas';

const home = defineCollection({
  loader: glob({ base: './src/content/home', pattern: '*.yaml' }),
  schema: homeFileSchema,
});

const projects = defineCollection({
  loader: glob({ base: './src/content/projects', pattern: '*.yaml' }),
  schema: projectSchema,
});

const certifications = defineCollection({
  loader: glob({ base: './src/content/certifications', pattern: '*.yaml' }),
  schema: certificationSchema,
});

const blog = defineCollection({
  loader: glob({ base: './src/content/blog', pattern: '**/*.md' }),
  schema: blogPostSchema,
});

export const collections = {
  home,
  projects,
  certifications,
  blog,
};
