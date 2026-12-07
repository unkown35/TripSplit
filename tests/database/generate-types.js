import { readFile, readdir, writeFile } from 'node:fs/promises'
import { URL } from 'node:url'
import { PGlite } from '@electric-sql/pglite'

const database = await PGlite.create()
const file = (path) => new URL(path, import.meta.url)

try {
  await database.exec(await readFile(file('./auth-stub.sql'), 'utf8'))
  const migrations = (await readdir(file('../../supabase/migrations/'))).filter((name) => name.endsWith('.sql')).sort()
  for (const migration of migrations) {
    await database.exec(await readFile(file(`../../supabase/migrations/${migration}`), 'utf8'))
  }

  const { rows: columns } = await database.query(`
    select table_name, column_name, data_type, udt_name, is_nullable = 'YES' as nullable,
      column_default is not null as defaulted
    from information_schema.columns where table_schema = 'public'
    order by table_name, ordinal_position
  `)
  const { rows: enums } = await database.query(`
    select typname as name, jsonb_agg(enumlabel order by enumsortorder) as labels
    from pg_enum join pg_type on pg_type.oid = enumtypid
    join pg_namespace on pg_namespace.oid = typnamespace
    where nspname = 'public' group by typname order by typname
  `)
  const { rows: relationships } = await database.query(`
    select source.relname as source, conname as name, target.relname as target,
      jsonb_agg(source_col.attname order by refs.position) as columns,
      jsonb_agg(target_col.attname order by refs.position) as target_columns,
      exists (
        select 1 from pg_constraint as u where u.conrelid = fk.conrelid
        and u.contype in ('u', 'p') and u.conkey = fk.conkey
      ) as one_to_one
    from pg_constraint as fk
    join pg_class as source on source.oid = fk.conrelid
    join pg_class as target on target.oid = fk.confrelid
    join unnest(fk.conkey, fk.confkey) with ordinality as refs(source_key, target_key, position) on true
    join pg_attribute as source_col on source_col.attrelid = source.oid and source_col.attnum = refs.source_key
    join pg_attribute as target_col on target_col.attrelid = target.oid and target_col.attnum = refs.target_key
    where fk.contype = 'f' and source.relnamespace = 'public'::regnamespace
      and target.relnamespace = 'public'::regnamespace
    group by fk.oid, source.relname, target.relname order by source.relname, conname
  `)
  const { rows: functions } = await database.query(`
    select p.proname as name, c.relname as row_type, t.typname as return_type, p.proretset as returns_set,
      coalesce((select jsonb_agg(jsonb_build_object('name', p.proargnames[a.position], 'type', arg.typname) order by a.position)
        from unnest(p.proargtypes) with ordinality a(oid,position) join pg_type arg on arg.oid=a.oid), '[]'::jsonb) as args
    from pg_proc p join pg_type t on t.oid = p.prorettype
    left join pg_class c on c.oid = t.typrelid
    where p.pronamespace = 'public'::regnamespace order by p.proname
  `)

  const primitives = {
    uuid: 'string', text: 'string', date: 'string', timestamptz: 'string',
    bool: 'boolean', int4: 'number', int8: 'number', float8: 'number', bytea: 'string', jsonb: 'Json',
  }
  const tables = Map.groupBy(columns, (column) => column.table_name)
  const output = [
    '// Generated from the applied local PostgreSQL migrations. Run npm run db:types to regenerate.',
    'export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]',
    '',
    'export type Database = {', '  public: {', '    Tables: {',
  ]

  for (const [name, fields] of tables) {
    output.push(`      ${name}: {`)
    for (const shape of ['Row', 'Insert', 'Update']) {
      output.push(`        ${shape}: {`)
      for (const field of fields) {
        const enumType = enums.some((entry) => entry.name === field.udt_name)
        const type = enumType ? `Database['public']['Enums']['${field.udt_name}']` : primitives[field.udt_name]
        if (!type) throw new Error(`Unsupported PostgreSQL type ${field.data_type} for ${name}.${field.column_name}`)
        const optional = shape === 'Update' || (shape === 'Insert' && (field.defaulted || field.nullable))
        output.push(`          ${field.column_name}${optional ? '?' : ''}: ${type}${field.nullable ? ' | null' : ''}`)
      }
      output.push('        }')
    }
    const foreignKeys = relationships.filter((relationship) => relationship.source === name)
    if (!foreignKeys.length) output.push('        Relationships: []')
    else {
      output.push('        Relationships: [')
      for (const relation of foreignKeys) {
        output.push(
          '          {',
          `            foreignKeyName: ${JSON.stringify(relation.name)}`,
          `            columns: ${JSON.stringify(relation.columns)}`,
          `            isOneToOne: ${relation.one_to_one}`,
          `            referencedRelation: ${JSON.stringify(relation.target)}`,
          `            referencedColumns: ${JSON.stringify(relation.target_columns)}`,
          '          },',
        )
      }
      output.push('        ]')
    }
    output.push('      }')
  }

  output.push('    }', '    Views: Record<never, never>', '    Functions: {')
  for (const entry of functions) {
    const returns = tables.has(entry.row_type)
      ? `Database['public']['Tables']['${entry.row_type}']['Row']`
      : primitives[entry.return_type]
    if (entry.returns_set || !returns || entry.args.some(arg => !arg.name || !primitives[arg.type])) {
      throw new Error(`Use the Supabase CLI to regenerate types for the changed function ${entry.name}.`)
    }
    output.push(
      `      ${entry.name}: {`,
      entry.args.length
        ? `        Args: { ${entry.args.map(arg => `${arg.name}: ${primitives[arg.type]} | null`).join('; ')} }`
        : '        Args: Record<never, never>',
      `        Returns: ${returns}`,
      '      }',
    )
  }
  output.push('    }', '    Enums: {')
  for (const entry of enums) output.push(`      ${entry.name}: ${entry.labels.map((label) => JSON.stringify(label)).join(' | ')}`)
  output.push('    }', '    CompositeTypes: Record<never, never>', '  }', '}', '')

  await writeFile(file('../../src/lib/supabase/database.types.ts'), output.join('\n'), 'utf8')
} finally {
  await database.close()
}
