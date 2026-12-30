import { metadata as build } from "@/lib/meta";
import { lookup } from "@/lib/catalog";
import { Destination } from "./content";
export const generateMetadata = () => build("home", "main");
export default function Home() {
  return <Destination place={lookup.get("서울숲")!} home />;
}
