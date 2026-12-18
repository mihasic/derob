#!/usr/bin/env node
/**
 * Fetches verified free-to-use (CC0 / CC-BY) 3D models, HDRIs, and textures
 * locally into public/assets/ so Driving Empire Web runs 100% offline.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ASSETS_DIR = path.join(ROOT, 'public', 'assets');

fs.mkdirSync(ASSETS_DIR, { recursive: true });

const manifest = {
  generatedAt: new Date().toISOString(),
  items: [],
};

async function downloadFile(url, destPath) {
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  const res = await fetch(url, {
    headers: { 'User-Agent': 'derob-driving-empire-asset-fetcher/1.0' },
    redirect: 'follow',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(destPath, buf);
  return buf.length;
}

async function fetchGitHubGlbDir(owner, repo, branch, dirPath, outSubdir, license, creator, filterFn = null) {
  const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${dirPath}?ref=${branch}`;
  console.log(`Listing GitHub CC0 models: ${owner}/${repo}/${dirPath}`);
  const res = await fetch(apiUrl, {
    headers: {
      'User-Agent': 'derob-driving-empire-asset-fetcher/1.0',
      Accept: 'application/vnd.github.v3+json',
    },
  });
  if (!res.ok) throw new Error(`GitHub API HTTP ${res.status} for ${apiUrl}`);
  const entries = await res.json();
  const files = entries.filter(
    (e) => e.type === 'file' && e.name.toLowerCase().endsWith('.glb') && (!filterFn || filterFn(e.name)),
  );
  const outDir = path.join(ASSETS_DIR, 'models', outSubdir);
  fs.mkdirSync(outDir, { recursive: true });

  const downloaded = [];
  for (const f of files) {
    const dst = path.join(outDir, f.name);
    if (!fs.existsSync(dst)) {
      await downloadFile(f.download_url, dst);
    }
    downloaded.push(f.name);
  }
  // Also fetch external Textures/colormap.png if present in the Kenney models directory
  const texEntry = entries.find((e) => e.type === 'dir' && e.name === 'Textures');
  if (texEntry) {
    const texRes = await fetch(texEntry.url, {
      headers: {
        'User-Agent': 'derob-driving-empire-asset-fetcher/1.0',
        Accept: 'application/vnd.github.v3+json',
      },
    });
    if (texRes.ok) {
      const texFiles = await texRes.json();
      for (const tf of texFiles) {
        if (tf.type === 'file' && tf.download_url) {
          const dst = path.join(outDir, 'Textures', tf.name);
          if (!fs.existsSync(dst)) {
            await downloadFile(tf.download_url, dst);
          }
        }
      }
    }
  }
  console.log(`  Ready: ${downloaded.length} GLB files in public/assets/models/${outSubdir}/`);
  manifest.items.push({
    name: `${owner}/${repo} (${dirPath})`,
    sourceUrl: `https://github.com/${owner}/${repo}/tree/${branch}/${dirPath}`,
    license,
    creator,
    localPath: `public/assets/models/${outSubdir}/`,
    fileCount: downloaded.length,
    files: downloaded,
  });
}

async function main() {
  // 1. Copy local Three.js Draco decoder into public/assets/draco/
  const dracoSrc = path.join(ROOT, 'node_modules', 'three', 'examples', 'jsm', 'libs', 'draco', 'gltf');
  const dracoDst = path.join(ASSETS_DIR, 'draco');
  fs.mkdirSync(dracoDst, { recursive: true });
  for (const f of fs.readdirSync(dracoSrc)) {
    fs.copyFileSync(path.join(dracoSrc, f), path.join(dracoDst, f));
  }
  console.log('Copied Three.js Draco decoder to public/assets/draco/');

  // 2. Flagship Three.js Ferrari 458 Italia GLB
  const ferrariDst = path.join(ASSETS_DIR, 'models', 'vehicles', 'ferrari.glb');
  if (!fs.existsSync(ferrariDst)) {
    const bytes = await downloadFile(
      'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/ferrari.glb',
      ferrariDst,
    );
    console.log(`Downloaded ferrari.glb (${(bytes / 1024).toFixed(1)} KB)`);
  } else {
    console.log('ferrari.glb already present');
  }
  manifest.items.push({
    name: 'Ferrari 458 Italia (Three.js Examples)',
    sourceUrl: 'https://github.com/mrdoob/three.js/blob/dev/examples/models/gltf/ferrari.glb',
    license: 'CC-BY 4.0 (Model by vicent091036, via Three.js Examples)',
    creator: 'vicent091036 / Three.js',
    localPath: 'public/assets/models/vehicles/ferrari.glb',
    bytes: fs.statSync(ferrariDst).size,
  });

  // 3. Official KenneyNL CC0 Starter Kits on GitHub (Vehicles, City Buildings, Roads, Trees)
  const ghSources = [
    {
      owner: 'KenneyNL',
      repo: 'Starter-Kit-Racing',
      branch: 'main',
      dirPath: 'models',
      outSubdir: 'kenney-racing',
      license: 'CC0 1.0 Universal',
      creator: 'Kenney (KenneyNL)',
    },
    {
      owner: 'KenneyNL',
      repo: 'Starter-Kit-City-Builder',
      branch: 'main',
      dirPath: 'models',
      outSubdir: 'kenney-city',
      license: 'CC0 1.0 Universal',
      creator: 'Kenney (KenneyNL)',
    },
    {
      owner: 'shorepine',
      repo: 'kenney',
      branch: 'main',
      dirPath: '3d/car',
      outSubdir: 'kenney-cars',
      license: 'CC0 1.0 Universal',
      creator: 'Kenney Car Kit (via shorepine/kenney CC0 mirror)',
      filter: (n) =>
        /^(hatchback-sports|sedan-sports|sedan|suv-luxury|suv|police|race-future|race|taxi|van|truck|delivery|ambulance|firetruck)\.glb$/i.test(
          n,
        ),
    },
    {
      owner: 'pmndrs',
      repo: 'racing-game',
      branch: 'main',
      dirPath: 'public/models',
      outSubdir: 'pmndrs-racing',
      license: 'CC0 1.0 Universal',
      creator: 'Poimandres (pmndrs/racing-game)',
      filter: (n) => /chassis|wheel|tree|pine/i.test(n),
    },
  ];

  for (const src of ghSources) {
    try {
      await fetchGitHubGlbDir(
        src.owner,
        src.repo,
        src.branch,
        src.dirPath,
        src.outSubdir,
        src.license,
        src.creator,
        src.filter ?? null,
      );
    } catch (err) {
      console.warn(`Warning: failed to fetch ${src.owner}/${src.repo}:`, err.message);
    }
  }

  // 4. Poly Haven CC0 1K HDRIs & Asphalt PBR Textures
  const polyHavenFiles = [
    {
      name: 'kloofendal_48d_partly_cloudy_puresky_1k.hdr',
      url: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/kloofendal_48d_partly_cloudy_puresky_1k.hdr',
      page: 'https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky',
      dest: 'hdri/kloofendal_48d_partly_cloudy_puresky_1k.hdr',
    },
    {
      name: 'kloppenheim_02_puresky_1k.hdr',
      url: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/kloppenheim_02_puresky_1k.hdr',
      page: 'https://polyhaven.com/a/kloppenheim_02_puresky',
      dest: 'hdri/kloppenheim_02_puresky_1k.hdr',
    },
    {
      name: 'asphalt_02_diff_1k.jpg',
      url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_02/asphalt_02_diff_1k.jpg',
      page: 'https://polyhaven.com/a/asphalt_02',
      dest: 'textures/asphalt_02_diff_1k.jpg',
    },
    {
      name: 'asphalt_02_rough_1k.jpg',
      url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_02/asphalt_02_rough_1k.jpg',
      page: 'https://polyhaven.com/a/asphalt_02',
      dest: 'textures/asphalt_02_rough_1k.jpg',
    },
  ];
  for (const ph of polyHavenFiles) {
    const dst = path.join(ASSETS_DIR, ph.dest);
    if (!fs.existsSync(dst)) {
      const bytes = await downloadFile(ph.url, dst);
      console.log(`Downloaded ${ph.name} (${(bytes / 1024).toFixed(1)} KB)`);
    } else {
      console.log(`${ph.name} already present`);
    }
    manifest.items.push({
      name: ph.name,
      sourceUrl: ph.page,
      downloadUrl: ph.url,
      license: 'CC0 1.0 Universal',
      creator: 'Poly Haven',
      localPath: `public/assets/${ph.dest}`,
      bytes: fs.statSync(dst).size,
    });
  }

  const manifestPath = path.join(ROOT, 'docs', 'ASSET_MANIFEST.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`\nWrote asset manifest to docs/ASSET_MANIFEST.json (${manifest.items.length} entries)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
