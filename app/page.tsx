import { metadata as build } from "@/lib/meta";
import { firstPlace } from "@/lib/catalog";
import { Destination } from "./content";
export const generateMetadata = () => build("home", "main");
export default function Home() {
  return <Destination place={firstPlace} home />;
}
