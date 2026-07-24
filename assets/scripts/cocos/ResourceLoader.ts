type LoadCallback<T> = (err: Error | null, asset: { json: T } | null) => void;

export class ResourceLoader {
  private cache: Map<string, any> = new Map();
  private loading: Map<string, Promise<any>> = new Map();
  private loader: ((path: string, cb: LoadCallback<any>) => void) | null = null;

  constructor(loader?: (path: string, cb: LoadCallback<any>) => void) {
    if (loader) this.loader = loader;
  }

  setLoader(loader: (path: string, cb: LoadCallback<any>) => void): void {
    this.loader = loader;
  }

  async loadJson<T>(path: string): Promise<T> {
    if (this.cache.has(path)) return this.cache.get(path) as T;

    if (this.loading.has(path)) return this.loading.get(path)! as Promise<T>;

    const promise = new Promise<T>((resolve, reject) => {
      if (!this.loader) {
        reject(new Error('ResourceLoader: loader not set. Call setLoader() before loadJson().'));
        return;
      }
      this.loader(path, (err, asset) => {
        if (err || !asset) {
          this.loading.delete(path);
          reject(err ?? new Error(`Resource not found: ${path}`));
          return;
        }
        const data = asset.json as T;
        this.cache.set(path, data);
        this.loading.delete(path);
        resolve(data);
      });
    });

    this.loading.set(path, promise);
    return promise;
  }

  clearCache(path?: string): void {
    if (path) {
      this.cache.delete(path);
      this.loading.delete(path);
    } else {
      this.cache.clear();
      this.loading.clear();
    }
  }
}

export const resourceLoader = new ResourceLoader();