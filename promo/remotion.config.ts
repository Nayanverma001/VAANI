import { Config } from "@remotion/cli/config";

// Keep lossless PNG intermediate frames so Obsidian near-black gradients and horizon glow never block or band before H.264 encode.
Config.setVideoImageFormat("png");
Config.setOverwriteOutput(true);
