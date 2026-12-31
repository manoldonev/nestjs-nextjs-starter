import { execFileSync } from 'node:child_process';
import path from 'node:path';

const ROOT = path.join(__dirname, '../../../..');

// The Terraform state holds the origin secret, and a saved plan or a generated
// file can hold it too (docs/security.md).
describe('files of Terraform that can hold the origin secret', () => {
  it('are ignored, and git tracks none of them', () => {
    const paths = [
      'infra/cloudflare/terraform.tfstate',
      'infra/cloudflare/terraform.tfstate.backup',
      'infra/cloudflare/change.tfplan',
      'infra/cloudflare/generated.tf',
      'infra/cloudflare/secret.auto.tfvars',
      'infra/cloudflare/.terraform/providers/plugin',
      'infra/vercel/terraform.tfstate',
    ];
    // `git check-ignore` prints the paths that a rule covers.
    const ignored = execFileSync(
      'git',
      ['check-ignore', '--no-index', ...paths],
      { cwd: ROOT, encoding: 'utf8' }
    );
    expect(ignored.trim().split('\n')).toEqual(paths);

    const tracked = execFileSync('git', ['ls-files', '-z'], {
      cwd: ROOT,
      encoding: 'utf8',
    })
      .split('\0')
      .filter((name) =>
        /\.tfstate(\.|$)|\.tfplan$|(^|\/)generated[^/]*\.tf$|\.auto\.tfvars$|(^|\/)\.terraform\//.test(
          name
        )
      );
    expect(tracked).toEqual([]);
  });
});
