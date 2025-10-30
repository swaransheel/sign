import {isPlatformServer} from '@angular/common';
import {HttpClient} from '@angular/common/http';
import {Translation, TRANSLOCO_SCOPE, TranslocoLoader} from '@jsverse/transloco';
import {inject, Injectable, PLATFORM_ID} from '@angular/core';

import {catchError, from, map, Observable} from 'rxjs';

@Injectable({providedIn: 'root'})
export class HttpLoader implements TranslocoLoader {
  private http = inject(HttpClient);
  private platformId = inject(PLATFORM_ID);

  getTranslation(langPath: string): Observable<Translation> {
    const assetPath = `assets/i18n/${langPath}.json`;
    if (isPlatformServer(this.platformId)) {
      return from(
        (async () => {
          const [fs, path] = await Promise.all([
            import(/* @vite-ignore */ 'node:fs/promises'),
            import(/* @vite-ignore */ 'node:path')
          ]);

          const candidates = [
            path.join(process.cwd(), 'src', assetPath),
            path.join(process.cwd(), assetPath),
            path.join(
              process.cwd(),
              'node_modules',
              '@sign-mt',
              'i18n',
              'build',
              assetPath.replace('assets/i18n/', '')
            )
          ];

          for (const filePath of candidates) {
            try {
              return await fs.readFile(filePath, 'utf-8');
            } catch (err: unknown) {
              const nodeError = err as {code?: string};
              if (nodeError?.code !== 'ENOENT') {
                throw err;
              }
            }
          }

          throw new Error(`Missing translation asset on server: ${assetPath}`);
        })()
      ).pipe(
        map(content => JSON.parse(content) as Translation),
        catchError(err => {
          console.error(`Couldn't load translation file '${assetPath}'`, err);
          throw err;
        })
      );
    }
    return this.http.get<Translation>(assetPath).pipe(
      catchError(err => {
        console.error(`Couldn't load translation file '${assetPath}'`, err);
        throw err;
      })
    );
  }
}

export const translocoScopes = {
  provide: TRANSLOCO_SCOPE,
  useValue: ['', 'countries', 'languages', 'signedLanguagesShort'],
};
