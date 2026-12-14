import { IMPORT_COLUMNS } from "@/server/services/admin";
import { Importer } from "./Importer";

export default function ImportPage() {
  return <Importer columns={IMPORT_COLUMNS} />;
}
