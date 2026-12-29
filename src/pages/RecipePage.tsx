import { useEffect, useState, type ChangeEvent } from "react";
import { useParams } from "react-router-dom";
import type { RecipeViewDto } from "../data/recipe";
import { useUser } from "../contexts/userContext";
import { useColorScheme } from "../service/useColorScheme";
import { getRecipesForHousehold } from "../service/householdApi";
import { Menubar } from "../components/menubar/Menubar";
import { BASE_URL } from "../service/api";

const recipeImagePath = (id: string) => `/recipeImages/${id}`;

async function getRecipeImage(id: string): Promise<Blob | null> {
    const url = recipeImagePath(id);
    const res = await fetch(BASE_URL + url, {
        method: "GET",
        credentials: "include",
    });

    if (res.status === 404) return null; // no image yet

    if (!res.ok) {
        throw new Error(`GET ${url} failed: ${res.status} ${res.statusText}`);
    }

    return res.blob();
}

async function uploadRecipeImage(id: string, file: File): Promise<void> {
    const url = recipeImagePath(id);
    const body = new FormData();
    body.append("file", file); // matches @RequestPart("file")

    const res = await fetch(BASE_URL + url, {
        method: "PUT",
        credentials: "include",
        body, // no Content-Type header, the browser adds it with the boundary
    });

    if (!res.ok) {
        throw new Error(`PUT ${url} failed: ${res.status} ${res.statusText}`);
    }
}

export const RecipePage = () => {
    const user = useUser();
    const { colorScheme } = useColorScheme();

    const { id } = useParams<{ id: string }>();

    const [loading, setLoading] = useState(true);
    const [recipes, setRecipes] = useState<RecipeViewDto[]>([]);
    const [image, setImage] = useState<Blob | null>(null);
    const [imageUrl, setImageUrl] = useState<string | null>(null);
    const [uploading, setUploading] = useState(false);

    const recipe = recipes.find((r) => r.id === id);

    useEffect(() => {
        const fetchRecipes = async () => {
            try {
                setRecipes(await getRecipesForHousehold(user.householdId!));
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        fetchRecipes();
    }, [user.householdId]);

    useEffect(() => {
        if (!id) return;
        let cancelled = false;
        setImage(null);

        getRecipeImage(id)
            .then((blob: Blob | null) => {
                if (!cancelled) setImage(blob);
            })
            .catch(console.error);

        return () => {
            cancelled = true;
        };
    }, [id]);

    useEffect(() => {
        if (!image) {
            setImageUrl(null);
            return;
        }
        const url = URL.createObjectURL(image);
        setImageUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [image]);

    const handleImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = ""; // allows picking the same file again
        if (!file || !id) return;

        setUploading(true);
        try {
            await uploadRecipeImage(id, file);
            setImage(file);
        } catch (err) {
            console.error(err);
        } finally {
            setUploading(false);
        }
    };

    return (
        <div className="flex flex-col items-center h-screen bg-neutral-900 overflow-hidden">
            <div className="w-full">
                <Menubar showMenuButtons={true} colorScheme={colorScheme} />
            </div>

            <div className="flex flex-col items-center p-4 w-full max-w-md space-y-6 overflow-y-auto mb-4">
                <h1 className="text-2xl font-bold text-neutral-300">Recipe Details</h1>

                {loading ? (
                    [13, 13, 64].map((height, idx) => (
                        <div
                            key={idx}
                            style={{ height: `${height * 0.25}rem` }}
                            className={`w-full shrink-0 bg-${colorScheme}-700 animate-pulse rounded-md border-2 border-dotted border-${colorScheme}-600`}
                        />
                    ))
                ) : !recipe ? (
                    <p className={`text-${colorScheme}-600`}>Recipe not found</p>
                ) : (
                    <>
                        <p className="w-full text-xl text-neutral-300 break-words">{recipe.name}</p>
                        <div className="flex flex-wrap gap-2 w-full">
                            {recipe.tags.map((tag) => (
                                <span
                                    key={tag}
                                    className={`px-2 rounded-md border-2 border-dotted border-${colorScheme}-600 text-neutral-300`}
                                >
                                    {tag}
                                </span>
                            ))}
                        </div>

                        <label
                            className={`relative flex items-center justify-center w-full aspect-[4/3] shrink-0 overflow-hidden rounded-md border-2 border-dotted border-${colorScheme}-600 cursor-pointer focus-within:border-solid`}
                        >
                            {imageUrl ? (
                                <img src={imageUrl} alt={recipe.name} className="w-full h-full object-cover" />
                            ) : (
                                <span className={`text-${colorScheme}-600`}>No image yet</span>
                            )}
                            <span
                                className={`absolute bottom-2 right-2 px-5 py-2 bg-${colorScheme}-600 text-neutral-300 rounded-md hover:bg-${colorScheme}-500 transition-all duration-200`}
                            >
                                {uploading ? "Uploading…" : imageUrl ? "Change image" : "Add image"}
                            </span>
                            <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={handleImageChange}
                                disabled={uploading}
                                className="sr-only"
                            />
                        </label>
                    </>
                )}
            </div>
        </div>
    );
};
