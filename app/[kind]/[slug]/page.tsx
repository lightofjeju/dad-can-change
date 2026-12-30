import { info, metadata, type Params } from "@/lib/meta";
import { lookup } from "@/lib/catalog";
import { notFound } from "next/navigation";
import { Destination, Directory } from "../../content";
export async function generateMetadata({ params }: Params) {
  const { kind, slug } = await params;
  return metadata(kind, slug);
}
export default async function Page({ params }: Params) {
  const { kind, slug } = await params;
  if (kind === "home") notFound();
  await info(kind, slug);
  const name = decodeURIComponent(slug);
  return kind === "p" ? (
    <Destination place={lookup.get(name)!} />
  ) : (
    <Directory kind={kind} slug={name} />
  );
}
