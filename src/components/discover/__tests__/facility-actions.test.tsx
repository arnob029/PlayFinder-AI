import {describe,it,expect,vi,beforeEach} from "vitest";
import {render,screen,fireEvent} from "@testing-library/react";
import {DiscoverPageContent} from "../DiscoverPageContent";
import type {FacilitySummary} from "@/lib/data/contracts";
import en from "../../../../messages/en/discover.json";
import bn from "../../../../messages/bn/discover.json";
const {map}=vi.hoisted(()=>({map:vi.fn()}));
vi.mock("@/lib/data/PlatformStoreContext",()=>({useOptionalPlatformStore:()=>null}));
vi.mock("@/components/map/FacilityMap",()=>({FacilityMap:(props:unknown)=>{map(props);return <div data-testid="selected-map"/>;}}));
const f:FacilitySummary={facilityId:"synthetic-1",slug:"synthetic-1",name:"Synthetic verified turf",ownerId:null,area:"Tejgaon",district:"Dhaka",division:"Dhaka",sports:["football"],amenities:[],verifiedType:"commercial_turf",verificationStatus:"pending_verification",ratingAvg:null,priceFrom:null,currency:"BDT",imageUrl:null,displayAddress:"Synthetic Road",verifiedCoordinates:{lat:23.7,lng:90.4}};
beforeEach(()=>vi.clearAllMocks());
describe("independent Discover facility actions",()=>{
 it.each(["en","bn"] as const)("selects a verified pending facility in the %s map without a profile navigation",locale=>{
  const messages=locale==="en"?en:bn;render(<DiscoverPageContent locale={locale} facilities={[]} pendingFacilities={[f]} markers={[]} useFixtureStore={false}/>);
  expect(screen.getByRole("link",{name:f.name})).toHaveAttribute("href",`/${locale}/facilities/${f.slug}`);
  fireEvent.click(screen.getByRole("button",{name:messages.results.show_on_map}));
  expect(map).toHaveBeenLastCalledWith(expect.objectContaining({center:f.verifiedCoordinates,selectedMarkerId:f.facilityId,markers:[expect.objectContaining({id:f.facilityId,coordinates:f.verifiedCoordinates})]}));
  const directions=screen.getByRole("link",{name:messages.results.directions});expect(directions).toHaveAttribute("target","_blank");expect(new URL(directions.getAttribute("href")!).searchParams.get("destination")).toBe("23.7,90.4");
  expect(screen.queryByRole("link",{name:messages.results.show_on_map})).not.toBeInTheDocument();
 });
 it("selects an unavailable location, shows the address and never creates a Directions destination",()=>{
  render(<DiscoverPageContent locale="en" facilities={[]} pendingFacilities={[{...f,verifiedCoordinates:undefined}]} markers={[]} useFixtureStore={false}/>);
  fireEvent.click(screen.getByRole("button",{name:en.results.show_on_map}));expect(screen.getByText("Synthetic Road")).toBeInTheDocument();expect(screen.getByText(/Verified coordinates unavailable/)).toHaveAttribute("role","status");
  expect(map).toHaveBeenLastCalledWith(expect.objectContaining({selectedMarkerId:f.facilityId,markers:[]}));
  expect(screen.queryByRole("link",{name:en.results.directions})).not.toBeInTheDocument();fireEvent.click(screen.getByRole("button",{name:en.results.directions}));expect(screen.getByText(/Directions unavailable:/)).toBeInTheDocument();
 });
});
